"""Jobs router: job CRUD, candidate upload/listing/status, batch actions, export."""

from fastapi import APIRouter, Depends, Query, UploadFile
from fastapi.responses import Response
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy.orm import selectinload

from app.db import get_session
from app.exceptions import NotFoundError, ValidationAppError
from app.models import Candidate, Job
from app.schemas.job import JobCreate, JobListPage, JobOut, JobUpdate
from app.schemas.leaderboard import BatchStatusOut, LeaderboardPage
from app.schemas.upload import (
    BatchRescoreOut,
    ClearCandidatesOut,
    UploadCandidatesOut,
)
from app.services import candidates as candidate_service
from app.services import jobs as job_service
from app.services.export import generate_shortlist_csv, safe_download_filename

router = APIRouter(prefix="/jobs", tags=["jobs"])


@router.post("", response_model=JobOut, status_code=201)
async def create_job(
    body: JobCreate,
    session: AsyncSession = Depends(get_session),
) -> JobOut:
    return await job_service.create_job(body, session)


@router.get("", response_model=JobListPage)
async def list_jobs(
    search: str | None = Query(default=None, max_length=200),
    limit: int = Query(
        default=job_service.DEFAULT_JOBS_PAGE_SIZE,
        ge=1,
        le=job_service.MAX_JOBS_PAGE_SIZE,
    ),
    cursor: str | None = Query(default=None),
    session: AsyncSession = Depends(get_session),
) -> JobListPage:
    return await job_service.list_jobs(search=search, limit=limit, cursor=cursor, session=session)


@router.get("/{job_id}", response_model=JobOut)
async def get_job(
    job_id: int,
    session: AsyncSession = Depends(get_session),
) -> JobOut:
    return await job_service.get_job(job_id, session)


@router.patch("/{job_id}", response_model=JobOut)
async def update_job(
    job_id: int,
    body: JobUpdate,
    session: AsyncSession = Depends(get_session),
) -> JobOut:
    return await job_service.update_job(job_id, body, session)


@router.delete("/{job_id}", status_code=204)
async def delete_job(
    job_id: int,
    session: AsyncSession = Depends(get_session),
) -> None:
    await job_service.delete_job(job_id, session)


@router.post("/{job_id}/candidates", response_model=UploadCandidatesOut, status_code=202)
async def upload_candidates(
    job_id: int,
    files: list[UploadFile],
    session: AsyncSession = Depends(get_session),
) -> UploadCandidatesOut:
    return await candidate_service.upload_candidates(job_id=job_id, files=files, session=session)


@router.post("/{job_id}/candidates/rescore", response_model=BatchRescoreOut, status_code=202)
async def rescore_job_candidates(
    job_id: int,
    session: AsyncSession = Depends(get_session),
) -> BatchRescoreOut:
    return await candidate_service.rescore_job_candidates(job_id, session)


@router.delete("/{job_id}/candidates", response_model=ClearCandidatesOut)
async def clear_candidates(
    job_id: int,
    session: AsyncSession = Depends(get_session),
) -> ClearCandidatesOut:
    return await candidate_service.clear_candidates(job_id, session)


@router.get("/{job_id}/candidates", response_model=LeaderboardPage)
async def get_leaderboard(
    job_id: int,
    search: str | None = Query(default=None, max_length=200),
    offset: int = Query(default=0, ge=0),
    limit: int = Query(default=20, ge=1, le=1000),
    sort_dir: str = Query(default="desc", pattern="^(asc|desc)$"),
    session: AsyncSession = Depends(get_session),
) -> LeaderboardPage:
    return await candidate_service.get_leaderboard(
        job_id=job_id,
        search=search,
        offset=offset,
        limit=limit,
        sort_dir=sort_dir,
        session=session,
    )


@router.get("/{job_id}/status", response_model=BatchStatusOut)
async def get_batch_status(
    job_id: int,
    session: AsyncSession = Depends(get_session),
) -> BatchStatusOut:
    return await candidate_service.get_batch_status(job_id, session)


@router.get("/{job_id}/export")
async def export_job(
    job_id: int,
    format: str = "csv",
    session: AsyncSession = Depends(get_session),
) -> Response:
    result = await session.execute(
        select(Job)
        .options(selectinload(Job.candidates).selectinload(Candidate.evaluation))
        .where(Job.id == job_id)
    )
    job = result.scalar_one_or_none()
    if not job:
        raise NotFoundError("Job not found")

    if format != "csv":
        raise ValidationAppError(f"Unsupported format: {format}", status_code=400)

    csv_bytes = generate_shortlist_csv(job, job.candidates)
    filename = safe_download_filename(job.title, "shortlist", "csv")
    return Response(
        content=csv_bytes,
        media_type="text/csv",
        headers={"Content-Disposition": f'attachment; filename="{filename}"'},
    )
