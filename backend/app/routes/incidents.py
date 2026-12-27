"""Incident management, investigation timeline, and report generation endpoints."""

import json
from fastapi import APIRouter, HTTPException, Query

from app.database import get_connection
from app.services.explainer import generate_triage_recommendation
from app.services.ioc_enrichment import enrich_incident_iocs
from app.services.sla_engine import compute_incident_sla

router = APIRouter(prefix="/api/incidents", tags=["Incidents"])


@router.get("")
def list_incidents(
    severity: str | None = Query(default=None),
    status: str | None = Query(default=None),
    search: str | None = Query(default=None),
) -> dict:
    """List grouped incidents with alert counts and optional filtering."""
    clauses: list[str] = []
    params: list[str] = []

    if severity and severity.upper() != "ALL":
        clauses.append("i.severity = ?")
        params.append(severity.upper())
    if status and status.upper() != "ALL":
        clauses.append("i.status = ?")
        params.append(status.upper())
    if search:
        like = f"%{search.strip()}%"
        clauses.append("(i.id LIKE ? OR i.title LIKE ? OR i.category LIKE ?)")
        params.extend([like, like, like])

    where_sql = f"WHERE {' AND '.join(clauses)}" if clauses else ""
    query = f"""
        SELECT i.*, COUNT(ia.alert_id) AS alert_count
        FROM incidents i
        LEFT JOIN incident_alerts ia ON ia.incident_id = i.id
        {where_sql}
        GROUP BY i.id
        ORDER BY i.risk_score DESC, i.created_at DESC
    """
    with get_connection() as conn:
        rows = conn.execute(query, params).fetchall()
    incidents = []
    for r in rows:
        item = dict(r)
        item.update(
            compute_incident_sla(
                severity=item["severity"],
                status=item["status"],
                created_at=item["created_at"],
            )
        )
        incidents.append(item)
    return {"incidents": incidents, "total": len(incidents)}


@router.get("/export/all")
def export_shift_handoff_bundle() -> dict:
    """Export a consolidated SOC shift-handoff JSON bundle of all incidents and decisions."""
    with get_connection() as conn:
        incidents = [
            dict(r)
            for r in conn.execute(
                """
                SELECT i.*, COUNT(ia.alert_id) AS alert_count,
                       ar.status AS approval_status, ar.analyst_name, ar.rationale
                FROM incidents i
                LEFT JOIN incident_alerts ia ON ia.incident_id = i.id
                LEFT JOIN approval_requests ar ON ar.incident_id = i.id
                GROUP BY i.id
                ORDER BY i.risk_score DESC, i.created_at DESC
                """
            ).fetchall()
        ]
        injections_detected = conn.execute(
            "SELECT COUNT(*) FROM alerts WHERE prompt_injection_detected = 1"
        ).fetchone()[0]

    return {
        "bundle_type": "sentinel_soc_shift_handoff",
        "total_incidents": len(incidents),
        "prompt_injections_quarantined": injections_detected,
        "incidents": incidents,
    }


@router.get("/{incident_id}")
def get_incident_detail(incident_id: str) -> dict:
    """Return full incident details, correlated alerts timeline, and approval status."""
    with get_connection() as conn:
        inc_row = conn.execute(
            "SELECT * FROM incidents WHERE id = ?", (incident_id,)
        ).fetchone()
        if not inc_row:
            raise HTTPException(status_code=404, detail="Incident not found")

        alert_rows = conn.execute(
            """
            SELECT a.*
            FROM alerts a
            JOIN incident_alerts ia ON ia.alert_id = a.id
            WHERE ia.incident_id = ?
            ORDER BY a.timestamp ASC
            """,
            (incident_id,),
        ).fetchall()

        ticket_row = conn.execute(
            """
            SELECT ar.*, p.name AS playbook_name, p.version AS playbook_version
            FROM approval_requests ar
            JOIN playbooks p ON p.id = ar.playbook_id
            WHERE ar.incident_id = ?
            ORDER BY ar.created_at DESC LIMIT 1
            """,
            (incident_id,),
        ).fetchone()

    alerts = []
    for row in alert_rows:
        item = dict(row)
        item["evidence"] = json.loads(item.pop("evidence_json", "{}"))
        item["prompt_injection_detected"] = bool(item["prompt_injection_detected"])
        alerts.append(item)

    inc_dict = dict(inc_row)
    inc_dict.update(
        compute_incident_sla(
            severity=inc_dict["severity"],
            status=inc_dict["status"],
            created_at=inc_dict["created_at"],
        )
    )

    return {
        "incident": inc_dict,
        "alerts": alerts,
        "approval_ticket": dict(ticket_row) if ticket_row else None,
    }


@router.get("/{incident_id}/iocs")
def get_incident_iocs(incident_id: str) -> dict:
    """Return read-only extracted IOC indicators and synthetic reputation tags."""
    with get_connection() as conn:
        try:
            return enrich_incident_iocs(conn, incident_id)
        except ValueError as exc:
            raise HTTPException(status_code=404, detail=str(exc)) from exc


@router.get("/{incident_id}/report")
def get_incident_report(incident_id: str) -> dict:
    """Generate a structured, export-ready incident report."""
    with get_connection() as conn:
        inc_row = conn.execute(
            "SELECT * FROM incidents WHERE id = ?", (incident_id,)
        ).fetchone()
        if not inc_row:
            raise HTTPException(status_code=404, detail="Incident not found")

        triage = generate_triage_recommendation(conn, incident_id)
        ticket_row = conn.execute(
            """
            SELECT * FROM approval_requests
            WHERE incident_id = ?
            ORDER BY created_at DESC LIMIT 1
            """,
            (incident_id,),
        ).fetchone()

    incident = dict(inc_row)
    ticket = dict(ticket_row) if ticket_row else None

    return {
        "report_version": "1.0",
        "incident_id": incident["id"],
        "title": incident["title"],
        "summary": triage["summary"],
        "risk_assessment": {
            "severity": incident["severity"],
            "risk_score": incident["risk_score"],
            "confidence": incident["confidence"],
            "explanation": incident["explanation"],
        },
        "alert_references": [a["id"] for a in triage["alerts"]],
        "evidence": triage["evidence_points"],
        "timeline": [
            {
                "timestamp": a["timestamp"],
                "alert_id": a["id"],
                "rule_name": a["rule_name"],
                "severity": a["severity"],
                "host": a["host"],
            }
            for a in triage["alerts"]
        ],
        "retrieved_playbook": triage["playbook"],
        "agent_recommendation": {
            "ai_mode": triage["ai_mode"],
            "recommended_action": triage["recommended_action"],
            "recommended_steps": triage["recommended_steps"],
            "uncertainty": triage["uncertainty"],
            "prompt_injection_guarded": triage["prompt_injection_guarded"],
        },
        "human_decision": {
            "ticket_id": ticket["id"] if ticket else None,
            "approval_status": ticket["status"] if ticket else "NOT_QUEUED",
            "analyst_name": ticket["analyst_name"] if ticket else None,
            "rationale": ticket["rationale"] if ticket else None,
            "decided_at": ticket["decided_at"] if ticket else None,
        },
        "final_review_status": incident["status"],
    }
