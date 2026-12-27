"""AI-assisted triage recommendation endpoints."""

from fastapi import APIRouter, HTTPException

from app.database import get_connection
from app.schemas import InjectionCheckRequest
from app.services.approval_service import create_approval_ticket
from app.services.explainer import generate_triage_recommendation
from app.services.ingestor import detect_prompt_injection

router = APIRouter(prefix="/api/triage", tags=["AI Triage"])


@router.post("/check-injection")
def check_untrusted_payload(body: InjectionCheckRequest) -> dict:
    """Evaluate untrusted text against Sentinel's prompt-injection guard (read-only)."""
    hits = detect_prompt_injection(body.payload)
    return {
        "injection_detected": len(hits) > 0,
        "matched_patterns": hits,
        "action_taken": "QUARANTINED_AS_UNTRUSTED_DATA" if hits else "CLEAN_TELEMETRY",
        "permissions_modified": False,
    }


@router.get("/{incident_id}")
def get_triage_recommendation(incident_id: str) -> dict:
    """Return bounded, explainable triage recommendation for an incident."""
    with get_connection() as conn:
        try:
            return generate_triage_recommendation(conn, incident_id)
        except ValueError as exc:
            raise HTTPException(status_code=404, detail=str(exc)) from exc


@router.post("/{incident_id}/ticket", status_code=201)
def create_review_ticket(incident_id: str) -> dict:
    """Prepare a human-approval review ticket for an incident."""
    with get_connection() as conn:
        try:
            ticket = create_approval_ticket(conn, incident_id)
            return {"ticket": ticket}
        except ValueError as exc:
            raise HTTPException(status_code=404, detail=str(exc)) from exc
