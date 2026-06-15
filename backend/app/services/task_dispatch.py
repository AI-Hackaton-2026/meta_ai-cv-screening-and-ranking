"""Small boundary around in-process background work."""

import asyncio
import logging
from collections.abc import Awaitable, Callable
from typing import Any

from app.db import AsyncSessionLocal
from app.services.scoring import process_job_candidates, score_candidate

logger = logging.getLogger(__name__)


def dispatch(coro_factory: Callable[[], Awaitable[Any]], *, name: str) -> asyncio.Task[Any]:
    async def _runner() -> Any:
        try:
            return await coro_factory()
        except Exception:
            logger.exception("Background task failed: %s", name)
            raise

    return asyncio.create_task(_runner(), name=name)


def dispatch_requirement_extraction(job_id: int) -> None:
    from app.services.jobs import extract_requirements_for_job

    dispatch(
        lambda: extract_requirements_for_job(job_id, AsyncSessionLocal),
        name=f"extract-job-{job_id}",
    )


def dispatch_candidate_scoring(candidate_id: int) -> None:
    dispatch(
        lambda: score_candidate(candidate_id, AsyncSessionLocal),
        name=f"score-candidate-{candidate_id}",
    )


def dispatch_candidate_batch_scoring(candidate_ids: list[int]) -> None:
    if not candidate_ids:
        return
    label = f"score-candidates-{candidate_ids[0]}-{len(candidate_ids)}"
    dispatch(lambda: process_job_candidates(candidate_ids, AsyncSessionLocal), name=label)
