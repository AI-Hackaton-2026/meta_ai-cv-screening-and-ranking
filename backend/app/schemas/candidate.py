"""Candidate-related API DTOs."""

from datetime import datetime

from pydantic import BaseModel

from app.constants import CandidateStatus
from app.schemas.evaluation import EvaluationOut


class CandidateOut(BaseModel):
    id: int
    job_id: int
    name: str
    email: str | None = None
    original_filename: str
    has_cv_preview: bool = False
    status: CandidateStatus
    error: str | None
    uploaded_at: datetime
    evaluation: EvaluationOut | None = None

    model_config = {"from_attributes": True}
