"""Requirement extraction LLM DTOs."""

from pydantic import BaseModel, Field

from app.constants import DEFAULT_WEIGHTS, Category, RequirementKind


class RequirementItem(BaseModel):
    """A single extracted job requirement."""

    text: str = Field(..., description="Concise requirement statement")
    kind: RequirementKind = Field(..., description="must_have or nice_to_have")
    category: Category = Field(..., description="skills, experience, education, or domain_fit")


class ExtractionResult(BaseModel):
    """Claude returns this when extracting requirements from a job description."""

    must_have: list[RequirementItem] = Field(
        default_factory=list,
        description="Requirements that are strictly necessary for the role",
    )
    nice_to_have: list[RequirementItem] = Field(
        default_factory=list,
        description="Requirements that are preferred but not essential",
    )
    suggested_weights: dict[Category, int] = Field(
        default_factory=lambda: DEFAULT_WEIGHTS.copy(),
        description="Suggested scoring weights per category, must sum to 100",
    )
