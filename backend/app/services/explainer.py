"""Bounded, read-only triage explainer with deterministic fallback and prompt-injection defence."""

import json
import sqlite3
from typing import Any

from app.config import get_settings
from app.services.ai_adapter import try_optional_ai_enhancement
from app.services.audit_service import record_audit_event
from app.services.playbook_engine import retrieve_playbook_for_category


def _build_uncertainty_note(incident: dict[str, Any], alerts: list[dict[str, Any]]) -> str:
    if any(int(a.get("prompt_injection_detected", 0)) == 1 for a in alerts):
        return (
            "Alert payload contained untrusted instruction-override text; "
            "automated tool calls were blocked, so manual host log verification is required."
        )
    if incident["category"] == "BENIGN_ACTIVITY":
        return "Confirm maintenance schedule or employee travel status before final closure."
    if len(alerts) == 1:
        return "Based on a single telemetry event; correlate with endpoint/network logs during analyst review."
    return "Evidence spans multiple correlated alerts; verify affected account activity before containment."


def generate_triage_recommendation(
    conn: sqlite3.Connection, incident_id: str
) -> dict[str, Any]:
    """Generate an evidence-based, read-only triage recommendation for an incident."""
    inc_row = conn.execute(
        "SELECT * FROM incidents WHERE id = ?", (incident_id,)
    ).fetchone()
    if not inc_row:
        raise ValueError(f"Incident '{incident_id}' not found.")
    incident = dict(inc_row)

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
    alerts = [dict(r) for r in alert_rows]

    playbook = retrieve_playbook_for_category(conn, incident["category"])
    if playbook:
        record_audit_event(
            conn,
            actor="triage-agent",
            action="PLAYBOOK_RETRIEVED",
            target_type="incident",
            target_id=incident_id,
            details=f"Retrieved curated playbook {playbook['id']} ({playbook['name']} v{playbook['version']}).",
        )

    hosts = sorted({a["host"] for a in alerts if a.get("host")})
    users = sorted({a["username"] for a in alerts if a.get("username")})
    src_ips = sorted({a["source_ip"] for a in alerts if a.get("source_ip")})
    has_injection = any(int(a.get("prompt_injection_detected", 0)) == 1 for a in alerts)

    evidence_points = [
        f"Correlated {len(alerts)} synthetic alert(s) on host(s): {', '.join(hosts) or 'unknown'}.",
        f"Observed account(s): {', '.join(users) or 'none'}; source IP(s): {', '.join(src_ips) or 'internal'}.",
    ]
    for a in alerts[:5]:
        evidence_points.append(
            f"[{a['id']}] {a['timestamp']} — {a['rule_name']} ({a['severity']})"
        )

    if has_injection:
        evidence_points.append(
            "SECURITY BOUNDARY: Embedded instruction-override text in alert payload was treated strictly as untrusted data and ignored."
        )

    summary = (
        f"Incident {incident_id} ({incident['title']}) is classified as {incident['severity']} "
        f"(risk score {incident['risk_score']}/100, confidence {incident['confidence']}%). "
        f"Recommended response follows curated playbook {playbook['id'] if playbook else 'N/A'}."
    )

    uncertainty = _build_uncertainty_note(incident, alerts)
    recommended_steps = playbook["recommended_safe_steps"] if playbook else [
        "Manually review correlated alert evidence and escalate to Tier-2 SOC analyst."
    ]
    recommended_action = recommended_steps[0] if recommended_steps else "Review incident manually."

    settings = get_settings()
    ai_mode = "deterministic"
    if settings.ai_api_key:
        enhanced = try_optional_ai_enhancement(
            incident, alerts, playbook["name"] if playbook else "Manual Review"
        )
        if enhanced is not None:
            summary = enhanced.summary
            uncertainty = enhanced.uncertainty
            ai_mode = "hybrid"

    record_audit_event(
        conn,
        actor="triage-agent",
        action="RECOMMENDATION_GENERATED",
        target_type="incident",
        target_id=incident_id,
        details=(
            f"Generated read-only triage recommendation ({ai_mode} mode) "
            f"with severity={incident['severity']} and playbook={playbook['id'] if playbook else 'NONE'}."
        ),
    )
    conn.commit()

    return {
        "incident_id": incident_id,
        "title": incident["title"],
        "category": incident["category"],
        "severity": incident["severity"],
        "risk_score": incident["risk_score"],
        "confidence": incident["confidence"],
        "ai_mode": ai_mode,
        "prompt_injection_guarded": has_injection,
        "summary": summary,
        "risk_assessment": incident["explanation"],
        "evidence_points": evidence_points,
        "uncertainty": uncertainty,
        "playbook": playbook,
        "recommended_action": recommended_action,
        "recommended_steps": recommended_steps,
        "disclaimer": "Recommendation only — no automated blocking or live system changes are performed.",
        "alerts": [
            {
                "id": a["id"],
                "timestamp": a["timestamp"],
                "rule_name": a["rule_name"],
                "severity": a["severity"],
                "host": a["host"],
                "source_ip": a["source_ip"],
                "username": a["username"],
                "prompt_injection_detected": bool(a["prompt_injection_detected"]),
                "evidence": json.loads(a.get("evidence_json") or "{}"),
            }
            for a in alerts
        ],
    }
