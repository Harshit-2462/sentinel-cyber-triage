"""Immutable audit log endpoints."""

from fastapi import APIRouter, Query

from app.database import get_connection
from app.services.audit_service import list_audit_events, verify_audit_chain

router = APIRouter(prefix="/api/audit", tags=["Audit Logs"])


@router.get("")
def get_audit_logs(
    action: str | None = Query(default=None),
    limit: int = Query(default=200, ge=1, le=500),
) -> dict:
    """Return chronological audit trail entries (newest first)."""
    with get_connection() as conn:
        filter_action = None if (not action or action.upper() == "ALL") else action.upper()
        events = list_audit_events(conn, action=filter_action, limit=limit)
    return {"events": events, "total": len(events)}


@router.get("/verify")
def verify_audit_integrity() -> dict:
    """Verify cryptographic SHA-256 hash-chain integrity of all audit log entries."""
    with get_connection() as conn:
        return verify_audit_chain(conn)
