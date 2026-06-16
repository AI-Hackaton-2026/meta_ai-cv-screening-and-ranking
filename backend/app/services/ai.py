"""
Gemini AI service.

Two public async functions:
  extract_requirements(job) -> ExtractionResult
  evaluate_candidate(job, requirements, cv_text) -> EvaluationResult

Both use Gemini's structured output feature (Pydantic response schemas)
which guarantees the response matches our Pydantic schemas.

Model is read from settings.gemini_model so it can be changed without a code
deploy. All calls are retried once on transient API errors.
"""

import asyncio
import logging
import re
from collections.abc import Mapping
from typing import Any, cast

# import anthropic
from google import genai
from google.genai import errors, types
from pydantic import BaseModel, ValidationError

from app.config import settings
from app.constants import (
    DEFAULT_WEIGHTS,
    VALID_CATEGORIES,
)
from app.schemas.evaluation import EvaluationResult, PromptEvaluationResult
from app.schemas.llm import ExtractionResult
from app.schemas.requirement import RequirementMatch

logger = logging.getLogger(__name__)

# Previous Claude client kept for rollback:
# _client = anthropic.AsyncAnthropic(api_key=settings.anthropic_api_key)
_client = genai.Client(api_key=settings.gemini_api_key)
GEMINI_MAX_OUTPUT_TOKENS = 8192

REQUIREMENTS_EXTRACTION_PROMPT = """\
You are an expert technical recruiter. Analyse the job title and description below \
and extract a structured list of candidate requirements.

Job Title: {title}

Job Description:
{description}

Instructions:
1. Extract MUST-HAVE requirements — hard blockers that eliminate unqualified candidates.
2. Extract NICE-TO-HAVE requirements — valuable but not essential.
3. Tag each requirement with one category: skills, experience, education, or domain_fit.
4. Suggest scoring weights (integers summing to 100) for the four categories, \
   reflecting how the job description prioritises them.
5. Be specific and concise — one clear statement per requirement.
"""

CANDIDATE_EVALUATION_PROMPT = """\
You are a senior technical recruiter conducting a rigorous, unbiased CV review.

JOB TITLE: {title}
JOB DESCRIPTION:
{description}

REQUIREMENTS (with IDs):
{requirements_block}

CANDIDATE CV:
{cv_text}

Instructions:
1. Extract the candidate's full name from the CV.
2. Score the candidate on each category (0-100). Be critical and calibrated \
   — 90+ is exceptional, 70-89 strong, 50-69 adequate, below 50 weak. For \
   each category, write a distinct rationale that explains only that category's \
   score. Do not reuse the same rationale across categories.
3. Keep category signals separate:
   - skills: weight demonstrated use (mentioned in project/role context with \
     outcomes) over bare keyword presence. Penalise CVs that list technologies \
     without any context of how they were used. Look for evidence of depth: \
     architecture decisions, scale, production ownership, or specific tooling \
     choices that show real familiarity rather than surface-level enumeration.
   - experience: years, seniority, production ownership, architectural scope, \
     backend complexity, team leadership, mentoring, and delivery track record. \
     Do not collapse this score just because the candidate used a different \
     language or framework; apply exact-stack penalties primarily in skills and \
     domain_fit. Compare experience by demonstrated scope, complexity, and \
     responsibility rather than by keyword overlap.
   - education: degrees, certifications, and relevant formal training.
   - domain_fit: industry/domain context, product type, methodology, and \
     role-context familiarity.
4. When recruiter weights emphasize experience, preserve that intent by making \
   the experience score reflect seniority and transferable backend depth rather \
   than exact keyword overlap.
5. For EACH requirement listed above, determine status ('met', 'partial', or \
   'unmet') and provide the exact quoted text evidence from the CV. If unmet, \
   quote empty string.
6. List 3-5 key strengths specific to this role.
7. List 3-5 notable gaps or concerns specific to this role.
8. Provide a recommendation: 'advance', 'hold', or 'reject'.
9. Write a 2-3 sentence recruiter summary explaining the recommendation.
10. Write a full reasoning paragraph explaining your evaluation process.

Be objective. Do not infer qualifications not stated in the CV.

You must respond ONLY with a JSON object that matches the following structure \
exactly. Do not include any markdown wrapper (like ```json) or trailing \
conversational text outside the JSON block.

{{
  "candidate_name": "Full Name",
  "category_scores": {{
    "skills": {{
      "score": 0-100,
      "rationale": "Skills-specific rationale."
    }},
    "experience": {{
      "score": 0-100,
      "rationale": "Experience-specific rationale."
    }},
    "education": {{
      "score": 0-100,
      "rationale": "Education-specific rationale."
    }},
    "domain_fit": {{
      "score": 0-100,
      "rationale": "Domain-fit-specific rationale."
    }}
  }},
  "requirements_analysis": [
    {{
      "requirement_id": "ID",
      "status": "met/partial/unmet",
      "evidence_quote": "Exact string from CV or empty string"
    }}
  ],
  "key_strengths": ["strength 1", "strength 2", "strength 3"],
  "notable_gaps": ["gap 1", "gap 2", "gap 3"],
  "recommendation": "advance/hold/reject",
  "recruiter_summary": "2-3 sentence summary text.",
  "evaluation_reasoning": "Full reasoning paragraph."
}}
"""


def _build_requirements_block(requirements: list) -> str:
    """Format requirements as a numbered list with IDs for the prompt."""
    lines = []
    for req in requirements:
        kind_label = "MUST-HAVE" if req.kind == "must_have" else "NICE-TO-HAVE"
        lines.append(f"[ID {req.id}] [{kind_label}] [{req.category.upper()}] {req.text}")
    return "\n".join(lines) if lines else "No requirements extracted yet."


def _valid_category_weights(weights: Mapping[Any, int]) -> bool:
    return (
        set(weights) == VALID_CATEGORIES
        and sum(weights.values()) == 100
        and all(weight >= 0 for weight in weights.values())
    )


def _coerce_requirement_id(requirement_id: int | str) -> int:
    if isinstance(requirement_id, int):
        return requirement_id

    match = re.search(r"\d+", requirement_id)
    if not match:
        raise ValueError(f"Invalid requirement_id from Claude: {requirement_id!r}")
    return int(match.group())


def _to_evaluation_result(prompt_result: PromptEvaluationResult) -> EvaluationResult:
    return EvaluationResult(
        candidate_name=prompt_result.candidate_name,
        category_scores=prompt_result.category_scores,
        requirement_matches=[
            RequirementMatch(
                requirement_id=_coerce_requirement_id(item.requirement_id),
                status=item.status,
                evidence=item.evidence_quote,
            )
            for item in prompt_result.requirements_analysis
        ],
        strengths=prompt_result.key_strengths,
        gaps=prompt_result.notable_gaps,
        recommendation=prompt_result.recommendation,
        summary=prompt_result.recruiter_summary,
        reasoning=prompt_result.evaluation_reasoning,
    )


async def _call_gemini[T: BaseModel](prompt: str, output_schema: type[T], attempt: int = 1) -> T:
    """
    Make a single structured-output call to Gemini.
    Retries once on APIError (network hiccup, rate limit 429, etc.).
    """
    try:
        response = await _client.aio.models.generate_content(
            model=settings.gemini_model,
            contents=prompt,
            config=types.GenerateContentConfig(
                max_output_tokens=GEMINI_MAX_OUTPUT_TOKENS,
                response_mime_type="application/json",
                response_schema=output_schema,
                temperature=0.2,
            ),
        )
        if response.parsed is not None:
            return cast(T, response.parsed)
        if not response.text:
            raise RuntimeError("Gemini returned an empty response")
        return output_schema.model_validate_json(response.text)
    except ValidationError as e:
        if attempt < 2:
            logger.warning("Gemini returned malformed JSON, retrying attempt %s...", attempt + 1)
            await asyncio.sleep(1)
            return await _call_gemini(prompt, output_schema, attempt=attempt + 1)
        raise RuntimeError("Gemini returned malformed JSON after retry") from e
    except errors.APIError as e:
        if attempt < 3 and e.code in {429, 503, 529}:
            logger.warning("Gemini API status %s, retrying attempt %s...", e.code, attempt + 1)
            await asyncio.sleep(30 if e.code == 429 else 3)
            return await _call_gemini(prompt, output_schema, attempt=attempt + 1)
        raise


# Previous Claude call kept for rollback:
# async def _call_claude[T](prompt: str, output_schema: type[T], attempt: int = 1) -> T:
#     """
#     Make a single structured-output call to Claude.
#     Retries once on APIError (network hiccup, rate limit 429, etc.).
#     """
#     try:
#         # `messages.create()` lacks `output_format` in this SDK.
#         # The stream API returns parsed output.
#         async with _client.messages.stream(
#             model=settings.claude_model,
#             max_tokens=4096,
#             messages=[{"role": "user", "content": prompt}],
#             output_format=output_schema,  # type: ignore[arg-type]
#         ) as stream:
#             async for _event in stream:
#                 pass
#             final_message = await stream.get_final_message()
#             return cast(T, final_message.parsed_output)
#     except anthropic.APIStatusError as e:
#         if attempt < 3 and e.status_code in {429, 503, 529}:
#             logger.warning(
#                 "Claude API status %s, retrying attempt %s...",
#                 e.status_code,
#                 attempt + 1,
#             )
#             await asyncio.sleep(30 if e.status_code == 429 else 3)
#             return await _call_claude(prompt, output_schema, attempt=attempt + 1)
#         raise


async def extract_requirements(job: object) -> ExtractionResult:
    """
    Ask Gemini to extract requirements from a job description.
    Returns ExtractionResult with must_have, nice_to_have, and suggested_weights.
    """
    prompt = REQUIREMENTS_EXTRACTION_PROMPT.format(
        title=job.title,  # type: ignore[attr-defined]
        description=job.description,  # type: ignore[attr-defined]
    )
    try:
        # Previous Claude call:
        # result = cast(ExtractionResult, await _call_claude(prompt, ExtractionResult))
        result = cast(ExtractionResult, await _call_gemini(prompt, ExtractionResult))
    except Exception as e:
        logger.exception(
            "Requirement extraction failed for job %s: %s",
            getattr(job, "id", "?"),
            e,
        )
        raise RuntimeError(f"Requirement extraction failed: {e}") from e

    for r in result.must_have:  # type: ignore[union-attr]
        r.kind = "must_have"
    for r in result.nice_to_have:  # type: ignore[union-attr]
        r.kind = "nice_to_have"
    if not result.suggested_weights or not _valid_category_weights(result.suggested_weights):
        result.suggested_weights = DEFAULT_WEIGHTS.copy()
    return result  # type: ignore[return-value]


async def evaluate_candidate(
    job: object,
    requirements: list,
    cv_text: str,
) -> EvaluationResult:
    """
    Ask Gemini to evaluate a candidate CV against the job and its requirements.
    Returns EvaluationResult with scores, matches, strengths, gaps, and recommendation.
    Raises on total failure (caller handles status=error).
    """
    if not cv_text.strip():
        raise ValueError("CV text is empty — the file may be a scanned image or corrupt.")

    requirements_block = _build_requirements_block(requirements)
    prompt = CANDIDATE_EVALUATION_PROMPT.format(
        title=job.title,  # type: ignore[attr-defined]
        description=job.description,  # type: ignore[attr-defined]
        requirements_block=requirements_block,
        cv_text=cv_text[:12000],  # guard against huge CVs exceeding context
    )

    # Previous Claude call:
    # result = cast(PromptEvaluationResult, await _call_claude(prompt, PromptEvaluationResult))
    result = cast(PromptEvaluationResult, await _call_gemini(prompt, PromptEvaluationResult))
    return _to_evaluation_result(result)
