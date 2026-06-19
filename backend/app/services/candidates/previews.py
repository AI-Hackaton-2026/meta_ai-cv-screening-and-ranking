"""CV preview loading."""

import logging
from dataclasses import dataclass

from sqlalchemy.ext.asyncio import AsyncSession

from app.exceptions import NotFoundError, UpstreamServiceError
from app.services.candidates.common import get_candidate_or_404
from app.services.storage import StorageError, download_cv

logger = logging.getLogger(__name__)


@dataclass(frozen=True)
class CvPreview:
    content: bytes | str
    media_type: str
    filename: str


async def get_cv_preview(candidate_id: int, session: AsyncSession) -> CvPreview:
    candidate = await get_candidate_or_404(candidate_id, session)
    if not candidate.storage_path:
        raise NotFoundError("Original CV file is not available")

    if candidate.original_filename.lower().endswith(".docx"):
        return CvPreview(
            content=candidate.raw_text,
            media_type="text/plain; charset=utf-8",
            filename="candidate-cv.txt",
        )

    try:
        content, content_type = await download_cv(candidate.storage_path)
    except StorageError as exc:
        logger.exception("Could not load stored CV for candidate %s", candidate_id)
        raise UpstreamServiceError("Could not load CV file from Supabase Storage") from exc

    return CvPreview(content=content, media_type=content_type, filename="candidate-cv.pdf")
