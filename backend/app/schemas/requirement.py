"""Requirement-related API and LLM DTOs."""

from pydantic import BaseModel, Field

from app.constants import Category, MatchStatus, RequirementKind


class RequirementOut(BaseModel):
    id: int
    text: str
    kind: RequirementKind
    category: Category

    model_config = {"from_attributes": True}


class RequirementMatchOut(BaseModel):
    requirement_id: int
    status: MatchStatus
    evidence: str


class RequirementMatch(BaseModel):
    """How well the candidate meets a specific requirement."""

    requirement_id: int = Field(..., description="ID of the Requirement row")
    status: MatchStatus = Field(..., description="met, partial, or unmet")
    evidence: str = Field(
        ...,
        description="Verbatim quote or direct reference from the CV supporting this status",
    )
