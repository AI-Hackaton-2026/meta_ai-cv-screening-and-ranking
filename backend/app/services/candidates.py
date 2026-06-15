"""Candidate application services."""

import logging
from dataclasses import dataclass
from datetime import UTC, datetime
from pathlib import Path
from urllib.parse import urlparse
from zoneinfo import ZoneInfo, ZoneInfoNotFoundError

from fastapi import UploadFile
from sqlalchemy import and_, asc, desc, func, not_, select
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy.orm import selectinload

from app.config import settings
from app.constants import CANDIDATE_DONE, CANDIDATE_PENDING, CANDIDATE_PROCESSING
from app.exceptions import (
    ConflictError,
    NotFoundError,
    ServiceUnavailableError,
    UpstreamServiceError,
    ValidationAppError,
)
from app.models import Candidate, Evaluation
from app.schemas.candidate import CandidateOut
from app.schemas.interview import InterviewInviteCreate, InterviewInviteOut
from app.schemas.leaderboard import BatchStatusOut, LeaderboardPage
from app.schemas.upload import (
    BatchRescoreOut,
    ClearCandidatesOut,
    FileUploadErrorOut,
    RescoreCandidateOut,
    UploadCandidatesOut,
)
from app.services.contact import extract_email
from app.services.email import EmailError, EmailNotConfiguredError, send_interview_invitation
from app.services.parsing import ParsingError, extract_text
from app.services.response_mapping import candidate_out, leaderboard_entry
from app.services.storage import StorageError, delete_cvs, download_cv, upload_cv
from app.services.task_dispatch import dispatch_candidate_batch_scoring, dispatch_candidate_scoring

logger = logging.getLogger(__name__)


@dataclass(frozen=True)
class CvPreview:
    content: bytes | str
    media_type: str
    filename: str


async def get_candidate_or_404(candidate_id: int, session: AsyncSession) -> Candidate:
    candidate = await session.get(Candidate, candidate_id)
    if not candidate:
        raise NotFoundError("Candidate not found")
    return candidate


async def get_candidate_detail(candidate_id: int, session: AsyncSession) -> CandidateOut:
    result = await session.execute(
        select(Candidate)
        .options(selectinload(Candidate.evaluation))
        .where(Candidate.id == candidate_id)
    )
    candidate = result.scalar_one_or_none()
    if not candidate:
        raise NotFoundError("Candidate not found")
    return candidate_out(candidate)


async def delete_candidate(candidate_id: int, session: AsyncSession) -> None:
    candidate = await get_candidate_or_404(candidate_id, session)
    if candidate.storage_path:
        try:
            await delete_cvs([candidate.storage_path])
        except StorageError as exc:
            logger.exception("Could not delete stored CV for candidate %s", candidate_id)
            raise UpstreamServiceError("Could not delete CV file from Supabase Storage") from exc

    await session.delete(candidate)
    await session.commit()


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


async def get_leaderboard(
    *,
    job_id: int,
    search: str | None,
    offset: int,
    limit: int,
    sort_dir: str,
    session: AsyncSession,
) -> LeaderboardPage:
    from app.services.jobs import get_job_or_404

    await get_job_or_404(job_id, session)
    search_term = search.strip() if search else None
    filters = [Candidate.job_id == job_id]
    if search_term:
        filters.append(Candidate.name.ilike(f"%{search_term}%"))

    done_filter = [*filters, Candidate.status == CANDIDATE_DONE]
    others_filter = [
        *filters,
        not_(and_(Candidate.status == CANDIDATE_DONE, Evaluation.id.is_not(None))),
    ]

    done_count = (
        await session.execute(select(func.count(Candidate.id)).join(Evaluation).where(*done_filter))
    ).scalar_one()
    others_count = (
        await session.execute(
            select(func.count(Candidate.id)).outerjoin(Evaluation).where(*others_filter)
        )
    ).scalar_one()

    total = done_count + others_count
    score_order = (
        asc(Evaluation.overall_score) if sort_dir == "asc" else desc(Evaluation.overall_score)
    )
    page_candidates: list[tuple[int, Candidate]] = []

    if offset < done_count:
        done_limit = min(limit, done_count - offset)
        done_result = await session.execute(
            select(Candidate)
            .join(Evaluation)
            .options(selectinload(Candidate.evaluation))
            .where(*done_filter)
            .order_by(score_order, Candidate.uploaded_at.desc(), Candidate.id.desc())
            .offset(offset)
            .limit(done_limit)
        )
        page_candidates.extend(
            (offset + index + 1, candidate)
            for index, candidate in enumerate(done_result.scalars().all())
        )

    remaining = limit - len(page_candidates)
    if remaining > 0:
        others_offset = max(offset - done_count, 0)
        others_result = await session.execute(
            select(Candidate)
            .outerjoin(Evaluation)
            .options(selectinload(Candidate.evaluation))
            .where(*others_filter)
            .order_by(Candidate.uploaded_at.desc(), Candidate.id.desc())
            .offset(others_offset)
            .limit(remaining)
        )
        page_candidates.extend(
            (done_count + 1, candidate) for candidate in others_result.scalars().all()
        )

    return LeaderboardPage(
        items=[leaderboard_entry(rank, candidate) for rank, candidate in page_candidates],
        total=total,
        offset=offset,
        limit=limit,
        search=search_term,
    )


async def get_batch_status(job_id: int, session: AsyncSession) -> BatchStatusOut:
    from app.services.jobs import get_job_or_404

    await get_job_or_404(job_id, session)
    result = await session.execute(
        select(Candidate.status, func.count(Candidate.id))
        .where(Candidate.job_id == job_id)
        .group_by(Candidate.status)
    )
    counts = {str(status): int(count) for status, count in result.tuples().all()}
    total = sum(counts.values())
    return BatchStatusOut(
        total=total,
        pending=counts.get("pending", 0),
        processing=counts.get("processing", 0),
        done=counts.get("done", 0),
        error=counts.get("error", 0),
    )


async def rescore_candidate(candidate_id: int, session: AsyncSession) -> RescoreCandidateOut:
    candidate = await get_candidate_or_404(candidate_id, session)
    if candidate.status == CANDIDATE_PROCESSING:
        return RescoreCandidateOut(message="Already processing", candidate_id=candidate_id)

    candidate.status = CANDIDATE_PENDING
    await session.commit()
    dispatch_candidate_scoring(candidate_id)
    return RescoreCandidateOut(message="Rescore queued", candidate_id=candidate_id)


async def rescore_job_candidates(job_id: int, session: AsyncSession) -> BatchRescoreOut:
    from app.services.jobs import get_job_or_404

    await get_job_or_404(job_id, session)
    result = await session.execute(
        select(Candidate).where(
            Candidate.job_id == job_id,
            Candidate.status.in_([CANDIDATE_DONE, "error"]),
        )
    )
    candidates = result.scalars().all()
    candidate_ids = []
    for candidate in candidates:
        candidate.status = CANDIDATE_PENDING
        candidate_ids.append(candidate.id)
    await session.commit()

    dispatch_candidate_batch_scoring(candidate_ids)
    return BatchRescoreOut(queued=len(candidate_ids), candidate_ids=candidate_ids)


async def send_interview_invite(
    *,
    candidate_id: int,
    body: InterviewInviteCreate,
    session: AsyncSession,
) -> InterviewInviteOut:
    result = await session.execute(
        select(Candidate).options(selectinload(Candidate.job)).where(Candidate.id == candidate_id)
    )
    candidate = result.scalar_one_or_none()
    if not candidate:
        raise NotFoundError("Candidate not found")

    if body.format == "online" and not _is_http_url(body.location):
        raise ValidationAppError("Online interviews require a valid link")

    try:
        scheduled_at = datetime.combine(body.date, body.time, tzinfo=ZoneInfo(body.timezone))
    except ZoneInfoNotFoundError as exc:
        raise ValidationAppError(f"Unknown timezone: {body.timezone}") from exc

    if scheduled_at.astimezone(UTC) < datetime.now(UTC):
        raise ValidationAppError("Interview time must be in the future")

    try:
        sent = await send_interview_invitation(candidate, candidate.job, body)
    except EmailNotConfiguredError as exc:
        raise ServiceUnavailableError(str(exc)) from exc
    except ValueError as exc:
        raise ValidationAppError(str(exc)) from exc
    except EmailError as exc:
        logger.exception("Could not send interview invitation for candidate %s", candidate_id)
        raise UpstreamServiceError(str(exc)) from exc

    candidate.email = body.email
    await session.commit()
    return InterviewInviteOut(
        message="Interview invitation sent",
        provider_message_id=sent.provider_message_id,
        candidate_id=candidate.id,
        email=body.email,
    )


async def get_cv_preview(candidate_id: int, session: AsyncSession) -> CvPreview:
    candidate = await get_candidate_or_404(candidate_id, session)
    if not candidate.storage_path:
        raise NotFoundError("Original CV file is not available")

    if candidate.original_filename.lower().endswith(".docx"):
        return CvPreview(
            content=candidate.raw_text,
            media_type="text/plain; charset=utf-8",
            filename="candidate-cv.txt",
        )

    try:
        content, content_type = await download_cv(candidate.storage_path)
    except StorageError as exc:
        logger.exception("Could not load stored CV for candidate %s", candidate_id)
        raise UpstreamServiceError("Could not load CV file from Supabase Storage") from exc

    return CvPreview(content=content, media_type=content_type, filename="candidate-cv.pdf")


async def get_candidate_with_eval(candidate_id: int, session: AsyncSession) -> Candidate:
    result = await session.execute(
        select(Candidate)
        .options(selectinload(Candidate.evaluation))
        .where(Candidate.id == candidate_id)
    )
    candidate = result.scalar_one_or_none()
    if not candidate:
        raise NotFoundError("Candidate not found")
    if not candidate.evaluation:
        raise NotFoundError("No evaluation found for this candidate")
    return candidate


def _candidate_name_from_filename(filename: str) -> str:
    return Path(filename).stem.replace("_", " ").replace("-", " ").title()


def _is_http_url(value: str) -> bool:
    parsed = urlparse(value)
    return parsed.scheme in {"http", "https"} and bool(parsed.netloc)
