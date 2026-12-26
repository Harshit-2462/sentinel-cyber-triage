"""Mandatory human-approval gate for Sentinel triage recommendations."""

import sqlite3
import uuid
from typing import Any

from app.services.audit_service import record_audit_event, utc_now_iso
from app.services.explainer import generate_triage_recommendation

DECISION_MAP = {
    "APPROVE": ("APPROVED_SIMULATED", "RESOLVED", "TICKET_APPROVED"),
    "REJECT": ("REJECTED", "DISMISSED", "TICKET_REJECTED"),
    "NEEDS_REVIEW": ("NEEDS_FURTHER_REVIEW", "OPEN", "TICKET_NEEDS_REVIEW"),
}


def create_approval_ticket(conn: sqlite3.Connection, incident_id: str) -> dict[str, Any]:
    """Prepare a human-review ticket for an incident (idempotent if pending ticket exists)."""
    existing = conn.execute(
        """
        SELECT * FROM approval_requests
        WHERE incident_id = ? AND status IN ('PENDING_APPROVAL', 'NEEDS_FURTHER_REVIEW')
        ORDER BY created_at DESC LIMIT 1
        """,
        (incident_id,),
    ).fetchone()
    if existing:
        return dict(existing)

    triage = generate_triage_recommendation(conn, incident_id)
    playbook = triage["playbook"]
    if not playbook:
        raise ValueError(f"No playbook available for incident '{incident_id}'.")

    ticket_id = f"TKT-{uuid.uuid4().hex[:8].upper()}"
    now_ts = utc_now_iso()

    conn.execute(
        """
        INSERT INTO approval_requests (
            id, incident_id, playbook_id, recommended_action, status,
            analyst_name, rationale, created_at, decided_at
        ) VALUES (?, ?, ?, ?, 'PENDING_APPROVAL', NULL, NULL, ?, NULL)
        """,
        (
            ticket_id,
            incident_id,
            playbook["id"],
            triage["recommended_action"],
            now_ts,
        ),
    )
    conn.execute(
        "UPDATE incidents SET status = 'PENDING_APPROVAL', updated_at = ? WHERE id = ?",
        (now_ts, incident_id),
    )
    record_audit_event(
        conn,
        actor="triage-agent",
        action="TICKET_CREATED",
        target_type="approval_request",
        target_id=ticket_id,
        details=f"Created human review ticket {ticket_id} for incident {incident_id} (status=PENDING_APPROVAL).",
    )
    conn.commit()

    row = conn.execute(
        "SELECT * FROM approval_requests WHERE id = ?", (ticket_id,)
    ).fetchone()
    return dict(row)


def decide_approval_ticket(
    conn: sqlite3.Connection,
    *,
    ticket_id: str,
    decision: str,
    analyst_name: str,
    rationale: str,
) -> dict[str, Any]:
    """Record mandatory human analyst decision without executing live actions."""
    normalized_decision = decision.strip().upper()
    if normalized_decision not in DECISION_MAP:
        raise ValueError(f"Unsupported decision '{decision}'. Use APPROVE, REJECT, or NEEDS_REVIEW.")
    if not analyst_name.strip():
        raise ValueError("analyst_name is required.")
    if not rationale.strip():
        raise ValueError("rationale is required.")

    ticket_row = conn.execute(
        "SELECT * FROM approval_requests WHERE id = ?", (ticket_id,)
    ).fetchone()
    if not ticket_row:
        raise ValueError(f"Approval ticket '{ticket_id}' not found.")

    ticket_status, incident_status, audit_action = DECISION_MAP[normalized_decision]
    now_ts = utc_now_iso()

    conn.execute(
        """
        UPDATE approval_requests
        SET status = ?, analyst_name = ?, rationale = ?, decided_at = ?
        WHERE id = ?
        """,
        (ticket_status, analyst_name.strip(), rationale.strip(), now_ts, ticket_id),
    )
    conn.execute(
        "UPDATE incidents SET status = ?, updated_at = ? WHERE id = ?",
        (incident_status, now_ts, ticket_row["incident_id"]),
    )
    record_audit_event(
        conn,
        actor=analyst_name.strip(),
        action=audit_action,
        target_type="approval_request",
        target_id=ticket_id,
        details=(
            f"Human analyst decision={ticket_status} on incident {ticket_row['incident_id']}. "
            f"Rationale: {rationale.strip()}"
        ),
    )
    conn.commit()

    updated = conn.execute(
        "SELECT * FROM approval_requests WHERE id = ?", (ticket_id,)
    ).fetchone()
    return dict(updated)


def list_approval_tickets(
    conn: sqlite3.Connection, status: str | None = None
) -> list[dict[str, Any]]:
    """List approval tickets enriched with incident and playbook context."""
    query = """
        SELECT ar.*, i.title AS incident_title, i.severity AS incident_severity,
               i.risk_score AS incident_risk_score, i.category AS incident_category,
               i.explanation AS incident_explanation,
               p.name AS playbook_name, p.version AS playbook_version
        FROM approval_requests ar
        JOIN incidents i ON i.id = ar.incident_id
        JOIN playbooks p ON p.id = ar.playbook_id
    """
    params: tuple[Any, ...] = ()
    if status:
        query += " WHERE ar.status = ?"
        params = (status.upper(),)
    query += " ORDER BY ar.created_at DESC"

    rows = conn.execute(query, params).fetchall()
    return [dict(row) for row in rows]
