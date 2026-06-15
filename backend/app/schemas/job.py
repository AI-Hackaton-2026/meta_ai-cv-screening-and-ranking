"""Job-related API DTOs."""

from datetime import datetime

from pydantic import BaseModel, Field

from app.constants import Category, ExtractionStatus
from app.schemas.requirement import RequirementOut


class JobCreate(BaseModel):
    title: str = Field(..., min_length=1, max_length=255)
    description: str = Field(..., min_length=10)


class JobUpdate(BaseModel):
    title: str | None = Field(None, min_length=1, max_length=255)
    description: str | None = None
    category_weights: dict[Category, int] | None = None


class JobOut(BaseModel):
    id: int
    title: str
    description: str
    extraction_status: ExtractionStatus
    extraction_error: str | None
    category_weights: dict[Category, int] | None
    created_at: datetime
    requirements: list[RequirementOut] = Field(default_factory=list)

    model_config = {"from_attributes": True}


class JobListItem(BaseModel):
    id: int
    title: str
    description: str
    extraction_status: ExtractionStatus
    created_at: datetime
    candidate_count: int = 0

    model_config = {"from_attributes": True}


class JobListPage(BaseModel):
    items: list[JobListItem]
    next_cursor: str | None = None
    has_more: bool
    limit: int
    search: str | None = None
