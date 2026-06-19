"""Candidate upload parsing and creation workflows."""

import logging
from pathlib import Path

from fastapi import UploadFile
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.config import settings
from app.constants import CANDIDATE_PENDING
from app.exceptions import ConflictError, UpstreamServiceError, ValidationAppError
from app.models import Candidate
from app.schemas.upload import ClearCandidatesOut, FileUploadErrorOut, UploadCandidatesOut
from app.services.contact import extract_email
from app.services.parsing import ParsingError, extract_text
from app.services.storage import StorageError, delete_cvs, upload_cv
from app.services.task_dispatch import dispatch_candidate_batch_scoring

logger = logging.getLogger(__name__)


async def upload_candidates(
    *,
    job_id: int,
    files: list[UploadFile],
    session: AsyncSession,
) -> UploadCandidatesOut:
    from app.services.jobs import get_job_or_404

    job = await get_job_or_404(job_id, session)
    if job.extraction_status != "done":
        raise ConflictError("Requirement extraction must finish before uploading CVs.")
    if not files:
        raise ValidationAppError("At least one file is required")

    candidate_ids: list[int] = []
    errors: list[FileUploadErrorOut] = []
    uploaded_paths: list[str] = []

    try:
        for file in files:
            content = await file.read()
            filename = file.filename or "upload"

            try:
                text = extract_text(filename, content)
            except ParsingError as exc:
                errors.append(FileUploadErrorOut(filename=filename, error=str(exc)))
                continue

            storage_path = None
            if settings.supabase_storage_enabled:
                try:
                    storage_path = await upload_cv(
                        job_id,
                        filename,
                        content,
                        file.content_type or "application/octet-stream",
                    )
                    uploaded_paths.append(storage_path)
                except StorageError as exc:
                    errors.append(FileUploadErrorOut(filename=filename, error=str(exc)))
                    continue

            candidate = Candidate(
                job_id=job_id,
                name=_candidate_name_from_filename(filename),
                email=extract_email(text),
                original_filename=filename,
                storage_path=storage_path,
                raw_text=text,
                status=CANDIDATE_PENDING,
            )
            session.add(candidate)
            await session.flush()
            candidate_ids.append(candidate.id)

        await session.commit()
    except Exception:
        await session.rollback()
        if uploaded_paths:
            try:
                await delete_cvs(uploaded_paths)
            except StorageError:
                logger.exception("Could not clean up CVs after database upload failure")
        raise

    dispatch_candidate_batch_scoring(candidate_ids)
    return UploadCandidatesOut(
        queued=len(candidate_ids),
        stored=len(uploaded_paths),
        storage_enabled=settings.supabase_storage_enabled,
        candidate_ids=candidate_ids,
        errors=errors,
    )


async def clear_candidates(job_id: int, session: AsyncSession) -> ClearCandidatesOut:
    from app.services.jobs import get_job_or_404

    await get_job_or_404(job_id, session)
    result = await session.execute(select(Candidate).where(Candidate.job_id == job_id))
    candidates = result.scalars().all()
    storage_paths = [candidate.storage_path for candidate in candidates if candidate.storage_path]

    if storage_paths:
        try:
            await delete_cvs(storage_paths)
        except StorageError as exc:
            logger.exception("Could not delete stored CVs for job %s", job_id)
            raise UpstreamServiceError("Could not delete CV files from Supabase Storage") from exc

    deleted_count = len(candidates)
    for candidate in candidates:
        await session.delete(candidate)
    await session.commit()
    return ClearCandidatesOut(deleted=deleted_count)


def _candidate_name_from_filename(filename: str) -> str:
    return Path(filename).stem.replace("_", " ").replace("-", " ").title()
