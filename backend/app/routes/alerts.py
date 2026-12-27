"""Alert ingestion and listing endpoints."""

import json
from fastapi import APIRouter, HTTPException, Query

from app.database import get_connection
from app.schemas import AlertCreateRequest
from app.services.approval_service import create_approval_ticket
from app.services.correlator import correlate_new_alerts
from app.services.ingestor import (
    ingest_alert,
    ingest_synthetic_dataset,
    seed_playbooks_from_catalog,
)
from app.services.scenario_generator import build_scenario_alerts

router = APIRouter(prefix="/api/alerts", tags=["Alerts"])


@router.get("")
def list_alerts(
    severity: str | None = Query(default=None),
    status: str | None = Query(default=None),
    search: str | None = Query(default=None),
) -> dict:
    """List ingested synthetic alerts with optional filtering."""
    clauses: list[str] = []
    params: list[str] = []

    if severity and severity.upper() != "ALL":
        clauses.append("a.severity = ?")
        params.append(severity.upper())
    if status and status.upper() != "ALL":
        clauses.append("a.status = ?")
        params.append(status.upper())
    if search:
        like = f"%{search.strip()}%"
        clauses.append(
            "(a.id LIKE ? OR a.host LIKE ? OR a.rule_name LIKE ? OR COALESCE(a.source_ip, '') LIKE ? OR COALESCE(a.username, '') LIKE ?)"
        )
        params.extend([like, like, like, like, like])

    where_sql = f"WHERE {' AND '.join(clauses)}" if clauses else ""
    query = f"""
        SELECT a.*, ia.incident_id
        FROM alerts a
        LEFT JOIN incident_alerts ia ON ia.alert_id = a.id
        {where_sql}
        ORDER BY a.timestamp DESC
    """
    with get_connection() as conn:
        rows = conn.execute(query, params).fetchall()

    items = []
    for row in rows:
        item = dict(row)
        item["evidence"] = json.loads(item.pop("evidence_json", "{}"))
        item["prompt_injection_detected"] = bool(item["prompt_injection_detected"])
        items.append(item)
    return {"alerts": items, "total": len(items)}


@router.post("", status_code=201)
def create_synthetic_alert(payload: AlertCreateRequest) -> dict:
    """Ingest a single synthetic alert and optionally correlate into incidents."""
    with get_connection() as conn:
        seed_playbooks_from_catalog(conn)
        alert, created = ingest_alert(conn, payload.model_dump())
        conn.commit()
        incidents = correlate_new_alerts(conn) if payload.auto_correlate else []
        for inc in incidents:
            create_approval_ticket(conn, inc["id"])

    return {
        "created": created,
        "alert": alert,
        "incidents_created": len(incidents),
    }


@router.post("/load-synthetic")
def load_synthetic_batch() -> dict:
    """Load the curated synthetic dataset, correlate incidents, and queue review tickets."""
    with get_connection() as conn:
        playbooks_seeded = seed_playbooks_from_catalog(conn)
        ingest_summary = ingest_synthetic_dataset(conn)
        incidents = correlate_new_alerts(conn)
        tickets_created = 0
        for inc in incidents:
            create_approval_ticket(conn, inc["id"])
            tickets_created += 1

    return {
        "playbooks_seeded": playbooks_seeded,
        "ingestion": ingest_summary,
        "incidents_created": len(incidents),
        "tickets_created": tickets_created,
    }


@router.post("/reset-demo")
def reset_demo_state() -> dict:
    """Clear synthetic alerts/incidents/tickets and re-seed curated playbooks for a fresh demo."""
    with get_connection() as conn:
        conn.execute("DELETE FROM approval_requests")
        conn.execute("DELETE FROM incident_alerts")
        conn.execute("DELETE FROM incidents")
        conn.execute("DELETE FROM alerts")
        conn.execute("DELETE FROM audit_logs")
        conn.commit()
        playbooks_seeded = seed_playbooks_from_catalog(conn)

    return {"reset": True, "playbooks_seeded": playbooks_seeded}


@router.post("/simulate-scenario")
def simulate_tabletop_scenario(scenario: str = Query(..., description="brute_force, phishing, or prompt_injection")) -> dict:
    """Inject an on-demand synthetic tabletop scenario, correlate it, and queue review."""
    try:
        alerts = build_scenario_alerts(scenario)
    except ValueError as exc:
        raise HTTPException(status_code=400, detail=str(exc)) from exc

    with get_connection() as conn:
        seed_playbooks_from_catalog(conn)
        for alert in alerts:
            ingest_alert(conn, alert)
        conn.commit()
        incidents = correlate_new_alerts(conn)
        tickets = [create_approval_ticket(conn, inc["id"]) for inc in incidents]

    return {
        "scenario": scenario,
        "alerts_ingested": len(alerts),
        "incidents_created": len(incidents),
        "tickets_created": len(tickets),
    }
