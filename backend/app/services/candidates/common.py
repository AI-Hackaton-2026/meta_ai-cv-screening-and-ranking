"""Shared candidate loading helpers."""

import logging

from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy.orm import selectinload

from app.exceptions import NotFoundError, UpstreamServiceError
from app.models import Candidate
from app.schemas.candidate import CandidateOut
from app.services.response_mapping import candidate_out
from app.services.storage import StorageError, delete_cvs

logger = logging.getLogger(__name__)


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
