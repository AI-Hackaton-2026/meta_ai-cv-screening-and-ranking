"""Candidates router: detail view, rescore, interviews, CV preview, PDF export."""

from fastapi import APIRouter, Depends
from fastapi.responses import PlainTextResponse, Response
from sqlalchemy.ext.asyncio import AsyncSession

from app.db import get_session
from app.exceptions import ValidationAppError
from app.schemas.candidate import CandidateOut
from app.schemas.interview import InterviewInviteCreate, InterviewInviteOut
from app.schemas.upload import RescoreCandidateOut
from app.services import candidates as candidate_service
from app.services.export import generate_candidate_pdf, safe_download_filename

router = APIRouter(prefix="/candidates", tags=["candidates"])


@router.get("/{candidate_id}", response_model=CandidateOut)
async def get_candidate(
    candidate_id: int,
    session: AsyncSession = Depends(get_session),
) -> CandidateOut:
    return await candidate_service.get_candidate_detail(candidate_id, session)


@router.delete("/{candidate_id}", status_code=204)
async def delete_candidate(
    candidate_id: int,
    session: AsyncSession = Depends(get_session),
) -> None:
    await candidate_service.delete_candidate(candidate_id, session)


@router.post("/{candidate_id}/interviews", response_model=InterviewInviteOut)
async def send_interview_invite(
    candidate_id: int,
    body: InterviewInviteCreate,
    session: AsyncSession = Depends(get_session),
) -> InterviewInviteOut:
    return await candidate_service.send_interview_invite(
        candidate_id=candidate_id,
        body=body,
        session=session,
    )


@router.post("/{candidate_id}/rescore", response_model=RescoreCandidateOut, status_code=202)
async def rescore_candidate(
    candidate_id: int,
    session: AsyncSession = Depends(get_session),
) -> RescoreCandidateOut:
    return await candidate_service.rescore_candidate(candidate_id, session)


@router.get("/{candidate_id}/cv-preview")
async def preview_candidate_cv(
    candidate_id: int,
    session: AsyncSession = Depends(get_session),
) -> Response:
    preview = await candidate_service.get_cv_preview(candidate_id, session)
    headers = {"Content-Disposition": f'inline; filename="{preview.filename}"'}
    if isinstance(preview.content, str):
        return PlainTextResponse(preview.content, media_type=preview.media_type, headers=headers)
    return Response(content=preview.content, media_type=preview.media_type, headers=headers)


@router.get("/{candidate_id}/export")
async def export_candidate(
    candidate_id: int,
    format: str = "pdf",
    session: AsyncSession = Depends(get_session),
) -> Response:
    if format != "pdf":
        raise ValidationAppError(f"Unsupported format: {format}", status_code=400)

    candidate = await candidate_service.get_candidate_with_eval(candidate_id, session)
    filename = safe_download_filename(candidate.name, "evaluation", "pdf")
    return Response(
        content=generate_candidate_pdf(candidate),
        media_type="application/pdf",
        headers={"Content-Disposition": f'attachment; filename="{filename}"'},
    )
