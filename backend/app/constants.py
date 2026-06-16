"""Shared domain constants and lightweight type aliases."""

from typing import Literal

Category = Literal["skills", "experience", "education", "domain_fit"]
RequirementKind = Literal["must_have", "nice_to_have"]
CandidateStatus = Literal["pending", "processing", "done", "error"]
ExtractionStatus = Literal["pending", "extracting", "done", "error"]
Recommendation = Literal["advance", "hold", "reject"]
MatchStatus = Literal["met", "partial", "unmet"]

CATEGORY_KEYS: tuple[Category, ...] = ("skills", "experience", "education", "domain_fit")
VALID_CATEGORIES = set(CATEGORY_KEYS)

DEFAULT_WEIGHTS: dict[Category, int] = {
    "skills": 35,
    "experience": 30,
    "education": 20,
    "domain_fit": 15,
}

CANDIDATE_PENDING: CandidateStatus = "pending"
CANDIDATE_PROCESSING: CandidateStatus = "processing"
CANDIDATE_DONE: CandidateStatus = "done"
CANDIDATE_ERROR: CandidateStatus = "error"

EXTRACTION_PENDING: ExtractionStatus = "pending"
EXTRACTION_EXTRACTING: ExtractionStatus = "extracting"
EXTRACTION_DONE: ExtractionStatus = "done"
EXTRACTION_ERROR: ExtractionStatus = "error"
