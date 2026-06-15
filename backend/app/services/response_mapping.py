"""Mapping helpers from ORM models/JSON columns to API DTOs."""

from typing import cast

from app.constants import CandidateStatus, Category, MatchStatus, Recommendation
from app.models import Candidate, Evaluation
from app.schemas.candidate import CandidateOut
from app.schemas.evaluation import CategoryScoreOut, EvaluationOut
from app.schemas.leaderboard import LeaderboardEntry
from app.schemas.requirement import RequirementMatchOut


def category_scores_out(category_scores: dict | None) -> dict[Category, CategoryScoreOut]:
    return {
        cast(Category, k): CategoryScoreOut(score=v["score"], rationale=v["rationale"])
        for k, v in (category_scores or {}).items()
    }


def evaluation_out(ev: Evaluation) -> EvaluationOut:
    matches = [
        RequirementMatchOut(
            requirement_id=m["requirement_id"],
            status=cast(MatchStatus, m["status"]),
            evidence=m["evidence"],
        )
        for m in (ev.requirement_matches or [])
    ]
    return EvaluationOut(
        id=ev.id,
        overall_score=ev.overall_score,
        category_scores=category_scores_out(ev.category_scores),
        requirement_matches=matches,
        strengths=ev.strengths or [],
        gaps=ev.gaps or [],
        recommendation=cast(Recommendation, ev.recommendation),
        summary=ev.summary,
        reasoning=ev.reasoning,
        model=ev.model,
        created_at=ev.created_at,
    )


def candidate_out(candidate: Candidate) -> CandidateOut:
    ev_out = evaluation_out(candidate.evaluation) if candidate.evaluation else None
    return CandidateOut(
        id=candidate.id,
        job_id=candidate.job_id,
        name=candidate.name,
        email=candidate.email,
        original_filename=candidate.original_filename,
        has_cv_preview=bool(candidate.storage_path),
        status=cast(CandidateStatus, candidate.status),
        error=candidate.error,
        uploaded_at=candidate.uploaded_at,
        evaluation=ev_out,
    )


def leaderboard_entry(rank: int, candidate: Candidate) -> LeaderboardEntry:
    ev = candidate.evaluation
    return LeaderboardEntry(
        rank=rank,
        id=candidate.id,
        name=candidate.name,
        original_filename=candidate.original_filename,
        status=cast(CandidateStatus, candidate.status),
        overall_score=ev.overall_score if ev else None,
        category_scores=category_scores_out(ev.category_scores) if ev else None,
        recommendation=cast(Recommendation, ev.recommendation) if ev else None,
        summary=ev.summary if ev else None,
        error=candidate.error,
    )
