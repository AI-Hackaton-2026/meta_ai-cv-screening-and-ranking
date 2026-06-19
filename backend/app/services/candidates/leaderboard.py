"""Leaderboard and batch status queries."""

from sqlalchemy import and_, asc, desc, func, not_, select
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy.orm import selectinload

from app.constants import CANDIDATE_DONE
from app.models import Candidate, Evaluation
from app.schemas.leaderboard import BatchStatusOut, LeaderboardPage
from app.services.response_mapping import leaderboard_entry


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
