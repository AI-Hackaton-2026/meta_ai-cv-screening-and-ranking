"""Candidate application service façade.

The router imports this package as ``app.services.candidates``. Keep public
functions re-exported here while implementation stays split by workflow.
"""

from app.services.candidates.common import (
    delete_candidate,
    get_candidate_detail,
    get_candidate_or_404,
    get_candidate_with_eval,
)
from app.services.candidates.interviews import send_interview_invite
from app.services.candidates.leaderboard import get_batch_status, get_leaderboard
from app.services.candidates.previews import CvPreview, get_cv_preview
from app.services.candidates.rescoring import rescore_candidate, rescore_job_candidates
from app.services.candidates.uploads import clear_candidates, upload_candidates

__all__ = [
    "CvPreview",
    "clear_candidates",
    "delete_candidate",
    "get_batch_status",
    "get_candidate_detail",
    "get_candidate_or_404",
    "get_candidate_with_eval",
    "get_cv_preview",
    "get_leaderboard",
    "rescore_candidate",
    "rescore_job_candidates",
    "send_interview_invite",
    "upload_candidates",
]
