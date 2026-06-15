"""Leaderboard and batch status API DTOs."""

from pydantic import BaseModel

from app.constants import CandidateStatus, Category, Recommendation
from app.schemas.evaluation import CategoryScoreOut


class LeaderboardEntry(BaseModel):
    """Leaderboard row with no raw CV text."""

    rank: int
    id: int
    name: str
    original_filename: str
    status: CandidateStatus
    overall_score: float | None
    category_scores: dict[Category, CategoryScoreOut] | None
    recommendation: Recommendation | None
    summary: str | None
    error: str | None = None

    model_config = {"from_attributes": True}


class LeaderboardPage(BaseModel):
    items: list[LeaderboardEntry]
    total: int
    offset: int
    limit: int
    search: str | None = None


class BatchStatusOut(BaseModel):
    total: int
    pending: int
    processing: int
    done: int
    error: int
