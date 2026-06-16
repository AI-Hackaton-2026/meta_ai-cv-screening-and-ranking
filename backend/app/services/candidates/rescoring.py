"""Candidate rescoring workflows."""

from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.constants import CANDIDATE_DONE, CANDIDATE_PENDING, CANDIDATE_PROCESSING
from app.models import Candidate
from app.schemas.upload import BatchRescoreOut, RescoreCandidateOut
from app.services.candidates.common import get_candidate_or_404
from app.services.task_dispatch import dispatch_candidate_batch_scoring, dispatch_candidate_scoring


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
