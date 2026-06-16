"""Interview invitation workflow."""

import logging
from datetime import UTC, datetime
from urllib.parse import urlparse
from zoneinfo import ZoneInfo, ZoneInfoNotFoundError

from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy.orm import selectinload

from app.exceptions import (
    NotFoundError,
    ServiceUnavailableError,
    UpstreamServiceError,
    ValidationAppError,
)
from app.models import Candidate
from app.schemas.interview import InterviewInviteCreate, InterviewInviteOut
from app.services.email import EmailError, EmailNotConfiguredError, send_interview_invitation

logger = logging.getLogger(__name__)


async def send_interview_invite(
    *,
    candidate_id: int,
    body: InterviewInviteCreate,
    session: AsyncSession,
) -> InterviewInviteOut:
    result = await session.execute(
        select(Candidate).options(selectinload(Candidate.job)).where(Candidate.id == candidate_id)
    )
    candidate = result.scalar_one_or_none()
    if not candidate:
        raise NotFoundError("Candidate not found")

    if body.format == "online" and not _is_http_url(body.location):
        raise ValidationAppError("Online interviews require a valid link")

    try:
        scheduled_at = datetime.combine(body.date, body.time, tzinfo=ZoneInfo(body.timezone))
    except ZoneInfoNotFoundError as exc:
        raise ValidationAppError(f"Unknown timezone: {body.timezone}") from exc

    if scheduled_at.astimezone(UTC) < datetime.now(UTC):
        raise ValidationAppError("Interview time must be in the future")

    try:
        sent = await send_interview_invitation(candidate, candidate.job, body)
    except EmailNotConfiguredError as exc:
        raise ServiceUnavailableError(str(exc)) from exc
    except ValueError as exc:
        raise ValidationAppError(str(exc)) from exc
    except EmailError as exc:
        logger.exception("Could not send interview invitation for candidate %s", candidate_id)
        raise UpstreamServiceError(str(exc)) from exc

    candidate.email = body.email
    await session.commit()
    return InterviewInviteOut(
        message="Interview invitation sent",
        provider_message_id=sent.provider_message_id,
        candidate_id=candidate.id,
        email=body.email,
    )


def _is_http_url(value: str) -> bool:
    parsed = urlparse(value)
    return parsed.scheme in {"http", "https"} and bool(parsed.netloc)
