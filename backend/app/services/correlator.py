"""Transparent rule-based alert correlation into security incidents."""

import sqlite3
import uuid
from datetime import datetime, timezone
from typing import Any

from app.services.audit_service import record_audit_event, utc_now_iso
from app.services.classifier import classify_incident

CORRELATION_WINDOW_SECONDS = 1800  # 30 minutes


def _parse_iso(ts: str) -> datetime:
    cleaned = ts.replace("Z", "+00:00")
    dt = datetime.fromisoformat(cleaned)
    return dt if dt.tzinfo else dt.replace(tzinfo=timezone.utc)


def _group_alerts(alerts: list[dict[str, Any]]) -> list[list[dict[str, Any]]]:
    """Group sorted alerts by (category, host) within a 30-minute time window."""
    sorted_alerts = sorted(alerts, key=lambda a: _parse_iso(a["timestamp"]))
    groups: list[list[dict[str, Any]]] = []

    for alert in sorted_alerts:
        alert_dt = _parse_iso(alert["timestamp"])
        placed = False

        for group in groups:
            anchor = group[-1]
            same_category = anchor["category"] == alert["category"]
            same_host = anchor["host"] == alert["host"]
            same_source = bool(anchor.get("source_ip")) and anchor.get("source_ip") == alert.get("source_ip")
            within_window = abs((alert_dt - _parse_iso(anchor["timestamp"])).total_seconds()) <= CORRELATION_WINDOW_SECONDS

            if same_category and (same_host or same_source) and within_window:
                group.append(alert)
                placed = True
                break

        if not placed:
            groups.append([alert])

    return groups


def _build_incident_title(group: list[dict[str, Any]]) -> str:
    category_label = group[0]["category"].replace("_", " ").title()
    host = group[0]["host"]
    if len(group) == 1:
        return f"{group[0]['rule_name']} on {host}"
    return f"{category_label} Campaign ({len(group)} alerts) on {host}"


def _build_grouping_reason(group: list[dict[str, Any]]) -> str:
    category = group[0]["category"]
    host = group[0]["host"]
    src_ips = sorted({a["source_ip"] for a in group if a.get("source_ip")})
    src_text = ", ".join(src_ips) if src_ips else "internal"
    if len(group) == 1:
        return f"Single {category} alert on host {host} (source: {src_text})."
    span_sec = int(
        abs((_parse_iso(group[-1]["timestamp"]) - _parse_iso(group[0]["timestamp"])).total_seconds())
    )
    return (
        f"Grouped {len(group)} {category} alerts targeting host {host} "
        f"(source IP(s): {src_text}) within {span_sec}s."
    )


def correlate_new_alerts(conn: sqlite3.Connection) -> list[dict[str, Any]]:
    """Correlate all NEW alerts into incidents, classify risk, and log audit events."""
    rows = conn.execute(
        """
        SELECT id, timestamp, source, source_ip, dest_ip, host, username,
               rule_name, category, severity, description, evidence_json,
               raw_log, prompt_injection_detected, status, created_at
        FROM alerts
        WHERE status = 'NEW'
        ORDER BY timestamp ASC
        """
    ).fetchall()
    new_alerts = [dict(row) for row in rows]
    if not new_alerts:
        return []

    groups = _group_alerts(new_alerts)
    created_incidents: list[dict[str, Any]] = []
    now_ts = utc_now_iso()

    for group in groups:
        incident_id = f"INC-{uuid.uuid4().hex[:8].upper()}"
        title = _build_incident_title(group)
        grouping_reason = _build_grouping_reason(group)
        classification = classify_incident(group)
        full_explanation = f"{grouping_reason} {classification['explanation']}"

        conn.execute(
            """
            INSERT INTO incidents (
                id, title, category, severity, risk_score, confidence,
                status, explanation, created_at, updated_at
            ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
            """,
            (
                incident_id,
                title,
                group[0]["category"],
                classification["severity"],
                classification["risk_score"],
                classification["confidence"],
                "OPEN",
                full_explanation,
                now_ts,
                now_ts,
            ),
        )

        for alert in group:
            conn.execute(
                "INSERT INTO incident_alerts (incident_id, alert_id) VALUES (?, ?)",
                (incident_id, alert["id"]),
            )
            conn.execute(
                "UPDATE alerts SET status = 'CORRELATED' WHERE id = ?",
                (alert["id"],),
            )

        record_audit_event(
            conn,
            actor="correlator",
            action="INCIDENT_CREATED",
            target_type="incident",
            target_id=incident_id,
            details=f"Created incident '{title}' from {len(group)} alert(s). {grouping_reason}",
        )
        record_audit_event(
            conn,
            actor="classifier",
            action="RISK_CLASSIFIED",
            target_type="incident",
            target_id=incident_id,
            details=(
                f"Classified as {classification['severity']} "
                f"(risk_score={classification['risk_score']}, confidence={classification['confidence']}%)."
            ),
        )

        created_incidents.append(
            {
                "id": incident_id,
                "title": title,
                "category": group[0]["category"],
                "severity": classification["severity"],
                "risk_score": classification["risk_score"],
                "confidence": classification["confidence"],
                "status": "OPEN",
                "alert_count": len(group),
                "explanation": full_explanation,
            }
        )

    conn.commit()
    return created_incidents
