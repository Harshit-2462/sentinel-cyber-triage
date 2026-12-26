"""Human analyst approval queue endpoints."""

from fastapi import APIRouter, HTTPException, Query

from app.database import get_connection
from app.schemas import ApprovalDecisionRequest
from app.services.approval_service import decide_approval_ticket, list_approval_tickets

router = APIRouter(prefix="/api/approvals", tags=["Approvals"])


@router.get("")
def get_approval_queue(status: str | None = Query(default=None)) -> dict:
    """List approval tickets with incident and playbook context."""
    with get_connection() as conn:
        filter_status = None if (not status or status.upper() == "ALL") else status.upper()
        tickets = list_approval_tickets(conn, status=filter_status)
    return {"tickets": tickets, "total": len(tickets)}


@router.post("/{ticket_id}/decide")
def submit_approval_decision(
    ticket_id: str, payload: ApprovalDecisionRequest
) -> dict:
    """Record human analyst approval, rejection, or further-review flag."""
    with get_connection() as conn:
        try:
            updated = decide_approval_ticket(
                conn,
                ticket_id=ticket_id,
                decision=payload.decision,
                analyst_name=payload.analyst_name,
                rationale=payload.rationale,
            )
            return {"ticket": updated}
        except ValueError as exc:
            message = str(exc)
            code = 404 if "not found" in message.lower() else 400
            raise HTTPException(status_code=code, detail=message) from exc
