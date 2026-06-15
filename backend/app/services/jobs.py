"""Job application services."""

import base64
import binascii
import json
import logging
from collections.abc import Mapping
from datetime import datetime
from typing import Any, cast

from sqlalchemy import and_, desc, func, select
from sqlalchemy.ext.asyncio import AsyncSession, async_sessionmaker
from sqlalchemy.orm import selectinload

from app.constants import (
    EXTRACTION_DONE,
    EXTRACTION_ERROR,
    EXTRACTION_EXTRACTING,
    VALID_CATEGORIES,
    ExtractionStatus,
)
from app.exceptions import NotFoundError, UpstreamServiceError, ValidationAppError
from app.models import Candidate, Evaluation, Job, Requirement
from app.schemas.job import JobCreate, JobListItem, JobListPage, JobOut, JobUpdate
from app.services.scoring import compute_overall_score
from app.services.storage import StorageError, delete_cvs
from app.services.task_dispatch import dispatch_requirement_extraction

logger = logging.getLogger(__name__)

DEFAULT_JOBS_PAGE_SIZE = 12
MAX_JOBS_PAGE_SIZE = 50


async def get_job_or_404(job_id: int, session: AsyncSession) -> Job:
    job = await session.get(Job, job_id)
    if not job:
        raise NotFoundError("Job not found")
    return job


async def create_job(body: JobCreate, session: AsyncSession) -> JobOut:
    job = Job(title=body.title, description=body.description)
    session.add(job)
    await session.commit()
    await session.refresh(job)

    dispatch_requirement_extraction(job.id)
    return await get_job(job.id, session)


async def list_jobs(
    *,
    search: str | None,
    limit: int,
    cursor: str | None,
    session: AsyncSession,
) -> JobListPage:
    search_term = search.strip() if search else None
    statement = select(Job)
    if search_term:
        statement = statement.where(Job.title.ilike(f"%{search_term}%"))
    if cursor:
        cursor_created_at, cursor_id = _decode_jobs_cursor(cursor)
        statement = statement.where(
            (Job.created_at < cursor_created_at)
            | and_(Job.created_at == cursor_created_at, Job.id < cursor_id)
        )

    result = await session.execute(
        statement.order_by(desc(Job.created_at), desc(Job.id)).limit(limit + 1)
    )
    jobs = result.scalars().all()
    page_jobs = jobs[:limit]
    has_more = len(jobs) > limit

    counts: dict[int, int] = {}
    if page_jobs:
        job_ids = [job.id for job in page_jobs]
        count_result = await session.execute(
            select(Candidate.job_id, func.count(Candidate.id))
            .where(Candidate.job_id.in_(job_ids))
            .group_by(Candidate.job_id)
        )
        counts = {int(job_id): int(count) for job_id, count in count_result.tuples().all()}

    return JobListPage(
        items=[
            JobListItem(
                id=job.id,
                title=job.title,
                description=job.description,
                extraction_status=cast(ExtractionStatus, job.extraction_status),
                created_at=job.created_at,
                candidate_count=counts.get(job.id, 0),
            )
            for job in page_jobs
        ],
        next_cursor=_encode_jobs_cursor(page_jobs[-1]) if has_more and page_jobs else None,
        has_more=has_more,
        limit=limit,
        search=search_term,
    )


async def get_job(job_id: int, session: AsyncSession) -> JobOut:
    result = await session.execute(
        select(Job).options(selectinload(Job.requirements)).where(Job.id == job_id)
    )
    job = result.scalar_one_or_none()
    if not job:
        raise NotFoundError("Job not found")
    return JobOut.model_validate(job)


async def update_job(job_id: int, body: JobUpdate, session: AsyncSession) -> JobOut:
    job = await get_job_or_404(job_id, session)

    if body.title is not None:
        job.title = body.title
    if body.description is not None:
        job.description = body.description
    if body.category_weights is not None:
        _validate_weights(body.category_weights)
        job.category_weights = body.category_weights

        ev_result = await session.execute(
            select(Evaluation)
            .join(Candidate, Evaluation.candidate_id == Candidate.id)
            .where(Candidate.job_id == job_id)
        )
        for ev in ev_result.scalars().all():
            ev.overall_score = compute_overall_score(ev.category_scores, body.category_weights)

    await session.commit()
    return await get_job(job_id, session)


async def delete_job(job_id: int, session: AsyncSession) -> None:
    job = await get_job_or_404(job_id, session)
    result = await session.execute(select(Candidate.storage_path).where(Candidate.job_id == job_id))
    storage_paths = [path for path in result.scalars().all() if path]

    if storage_paths:
        try:
            await delete_cvs(storage_paths)
        except StorageError as exc:
            logger.exception("Could not delete stored CVs for job %s", job_id)
            raise UpstreamServiceError("Could not delete CV files from Supabase Storage") from exc

    await session.delete(job)
    await session.commit()


async def extract_requirements_for_job(
    job_id: int,
    session_factory: async_sessionmaker[AsyncSession],
) -> None:
    """Background task: extract requirements and update job in the database."""
    from app.services.claude import extract_requirements

    async with session_factory() as session:
        job = await session.get(Job, job_id)
        if not job:
            return
        job.extraction_status = EXTRACTION_EXTRACTING
        await session.commit()

    async with session_factory() as session:
        job = await session.get(Job, job_id)
        if not job:
            return
        try:
            result = await extract_requirements(job)
            for item in result.must_have:
                session.add(
                    Requirement(
                        job_id=job_id,
                        text=item.text,
                        kind="must_have",
                        category=item.category,
                    )
                )
            for item in result.nice_to_have:
                session.add(
                    Requirement(
                        job_id=job_id,
                        text=item.text,
                        kind="nice_to_have",
                        category=item.category,
                    )
                )
            job.category_weights = result.suggested_weights
            job.extraction_status = EXTRACTION_DONE
            job.extraction_error = None
            await session.commit()
        except Exception as exc:
            logger.exception("Requirement extraction failed for job %s", job_id)
            job.extraction_status = EXTRACTION_ERROR
            job.extraction_error = str(exc)[:500]
            await session.commit()


def _validate_weights(weights: Mapping[Any, int]) -> None:
    if set(weights) != VALID_CATEGORIES:
        raise ValidationAppError(
            "Weights must include exactly: skills, experience, education, domain_fit"
        )
    if any(weight < 0 for weight in weights.values()):
        raise ValidationAppError("Weights cannot be negative")
    if sum(weights.values()) != 100:
        raise ValidationAppError("Weights must sum to 100")


def _encode_jobs_cursor(job: Job) -> str:
    payload = {"created_at": job.created_at.isoformat(), "id": job.id}
    raw = json.dumps(payload, separators=(",", ":")).encode()
    return base64.urlsafe_b64encode(raw).decode()


def _decode_jobs_cursor(cursor: str) -> tuple[datetime, int]:
    try:
        raw = base64.urlsafe_b64decode(cursor.encode())
        payload = json.loads(raw.decode())
        created_at = datetime.fromisoformat(payload["created_at"])
        job_id = int(payload["id"])
    except (KeyError, TypeError, ValueError, json.JSONDecodeError, binascii.Error):
        raise ValidationAppError("Invalid jobs cursor") from None
    return created_at, job_id
