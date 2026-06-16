"""Pydantic schema package exports.

Import domain-specific schemas from modules such as ``app.schemas.job`` or
``app.schemas.evaluation``. Package-level exports are kept for compatibility.
"""

from app.constants import DEFAULT_WEIGHTS, VALID_CATEGORIES
from app.schemas.candidate import CandidateOut
from app.schemas.evaluation import (
    CategoryScore,
    CategoryScoreOut,
    CategoryScoreSet,
    EvaluationOut,
    EvaluationResult,
    PromptEvaluationResult,
    PromptRequirementAnalysis,
)
from app.schemas.interview import InterviewInviteCreate, InterviewInviteOut
from app.schemas.job import JobCreate, JobListItem, JobListPage, JobOut, JobUpdate
from app.schemas.leaderboard import BatchStatusOut, LeaderboardEntry, LeaderboardPage
from app.schemas.llm import ExtractionResult, RequirementItem
from app.schemas.requirement import RequirementMatch, RequirementMatchOut, RequirementOut
from app.schemas.upload import (
    BatchRescoreOut,
    ClearCandidatesOut,
    FileUploadErrorOut,
    RescoreCandidateOut,
    UploadCandidatesOut,
)

__all__ = [
    "DEFAULT_WEIGHTS",
    "VALID_CATEGORIES",
    "BatchRescoreOut",
    "BatchStatusOut",
    "CandidateOut",
    "CategoryScore",
    "CategoryScoreOut",
    "CategoryScoreSet",
    "ClearCandidatesOut",
    "EvaluationOut",
    "EvaluationResult",
    "ExtractionResult",
    "FileUploadErrorOut",
    "InterviewInviteCreate",
    "InterviewInviteOut",
    "JobCreate",
    "JobListItem",
    "JobListPage",
    "JobOut",
    "JobUpdate",
    "LeaderboardEntry",
    "LeaderboardPage",
    "PromptEvaluationResult",
    "PromptRequirementAnalysis",
    "RequirementItem",
    "RequirementMatch",
    "RequirementMatchOut",
    "RequirementOut",
    "RescoreCandidateOut",
    "UploadCandidatesOut",
]
