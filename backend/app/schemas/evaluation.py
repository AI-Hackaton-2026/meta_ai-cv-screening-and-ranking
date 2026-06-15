"""Evaluation-related API and LLM DTOs."""

from datetime import datetime

from pydantic import BaseModel, Field

from app.constants import Category, MatchStatus, Recommendation
from app.schemas.requirement import RequirementMatch, RequirementMatchOut


class CategoryScoreOut(BaseModel):
    score: float
    rationale: str


class EvaluationOut(BaseModel):
    id: int
    overall_score: float
    category_scores: dict[Category, CategoryScoreOut]
    requirement_matches: list[RequirementMatchOut]
    strengths: list[str]
    gaps: list[str]
    recommendation: Recommendation
    summary: str
    reasoning: str
    model: str
    created_at: datetime

    model_config = {"from_attributes": True}


class CategoryScore(BaseModel):
    """Per-category score with rationale."""

    score: float = Field(..., ge=0, le=100, description="Score 0-100")
    rationale: str = Field(..., description="One-paragraph explanation of the score")


class CategoryScoreSet(BaseModel):
    """Required scores for all four scoring categories."""

    skills: CategoryScore = Field(..., description="Technical skills score and rationale")
    experience: CategoryScore = Field(
        ..., description="Professional experience score and rationale"
    )
    education: CategoryScore = Field(
        ..., description="Education and credentials score and rationale"
    )
    domain_fit: CategoryScore = Field(
        ..., description="Domain and role-context fit score and rationale"
    )


class PromptRequirementAnalysis(BaseModel):
    """Per-requirement analysis shape requested in the evaluation prompt."""

    requirement_id: int | str = Field(..., description="ID of the Requirement row")
    status: MatchStatus
    evidence_quote: str = Field(
        ...,
        description="Exact string from the CV supporting this status, or empty string if unmet",
    )


class PromptEvaluationResult(BaseModel):
    """Claude output shape for the candidate evaluation prompt."""

    candidate_name: str = Field(..., description="Candidate's full name as found in the CV")
    category_scores: CategoryScoreSet = Field(
        ...,
        description="Per-category scores and distinct rationales",
    )
    requirements_analysis: list[PromptRequirementAnalysis]
    key_strengths: list[str] = Field(..., description="3-5 key strengths")
    notable_gaps: list[str] = Field(..., description="3-5 notable gaps or concerns")
    recommendation: Recommendation
    recruiter_summary: str = Field(..., description="2-3 sentence recruiter-ready summary")
    evaluation_reasoning: str = Field(..., description="Full reasoning paragraph")


class EvaluationResult(BaseModel):
    """Claude returns this when evaluating a candidate against a job."""

    candidate_name: str = Field(..., description="Candidate's full name as found in the CV")
    category_scores: CategoryScoreSet = Field(
        ...,
        description="Scores for all categories: skills, experience, education, domain_fit",
    )
    requirement_matches: list[RequirementMatch]
    strengths: list[str] = Field(..., description="3-5 key strengths relative to this specific job")
    gaps: list[str] = Field(..., description="3-5 notable gaps or missing qualifications")
    recommendation: Recommendation = Field(..., description="advance, hold, or reject")
    summary: str = Field(
        ...,
        description=(
            "2-3 sentence recruiter-ready summary: who the candidate is, "
            "why they fit (or don't), and the recommendation rationale"
        ),
    )
    reasoning: str = Field(
        ...,
        description="Concise evaluator rationale behind the evaluation",
    )
