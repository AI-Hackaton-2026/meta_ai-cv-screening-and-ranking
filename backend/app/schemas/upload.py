"""Upload, delete, and rescore API DTOs."""

from pydantic import BaseModel, Field


class FileUploadErrorOut(BaseModel):
    filename: str
    error: str


class UploadCandidatesOut(BaseModel):
    queued: int
    stored: int
    storage_enabled: bool
    candidate_ids: list[int]
    errors: list[FileUploadErrorOut] = Field(default_factory=list)


class ClearCandidatesOut(BaseModel):
    deleted: int


class RescoreCandidateOut(BaseModel):
    message: str
    candidate_id: int


class BatchRescoreOut(BaseModel):
    queued: int
    candidate_ids: list[int]
