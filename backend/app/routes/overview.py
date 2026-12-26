"""SOC Overview KPI and chart aggregation endpoints."""

from fastapi import APIRouter

from app.database import get_connection

router = APIRouter(prefix="/api/overview", tags=["Overview"])


@router.get("")
def get_soc_overview() -> dict:
    """Return real-time KPIs and chart series computed from SQLite."""
    with get_connection() as conn:
        total_alerts = conn.execute("SELECT COUNT(*) FROM alerts").fetchone()[0]
        open_incidents = conn.execute(
            "SELECT COUNT(*) FROM incidents WHERE status IN ('OPEN', 'PENDING_APPROVAL')"
        ).fetchone()[0]
        high_priority_incidents = conn.execute(
            "SELECT COUNT(*) FROM incidents WHERE severity IN ('HIGH', 'CRITICAL')"
        ).fetchone()[0]
        pending_approvals = conn.execute(
            "SELECT COUNT(*) FROM approval_requests WHERE status IN ('PENDING_APPROVAL', 'NEEDS_FURTHER_REVIEW')"
        ).fetchone()[0]
        reviewed_incidents = conn.execute(
            "SELECT COUNT(*) FROM approval_requests WHERE status IN ('APPROVED_SIMULATED', 'REJECTED')"
        ).fetchone()[0]
        resolved_incidents = conn.execute(
            "SELECT COUNT(*) FROM incidents WHERE status IN ('RESOLVED', 'DISMISSED')"
        ).fetchone()[0]
        injections_blocked = conn.execute(
            "SELECT COUNT(*) FROM alerts WHERE prompt_injection_detected = 1"
        ).fetchone()[0]

        sev_rows = conn.execute(
            "SELECT severity, COUNT(*) AS count FROM incidents GROUP BY severity"
        ).fetchall()
        severity_map = {"CRITICAL": 0, "HIGH": 0, "MEDIUM": 0, "LOW": 0}
        for row in sev_rows:
            if row["severity"] in severity_map:
                severity_map[row["severity"]] = row["count"]

        cat_rows = conn.execute(
            "SELECT category, COUNT(*) AS count FROM incidents GROUP BY category ORDER BY count DESC"
        ).fetchall()

        timeline_rows = conn.execute(
            """
            SELECT substr(timestamp, 1, 13) || ':00Z' AS bucket, COUNT(*) AS count
            FROM alerts
            GROUP BY bucket
            ORDER BY bucket ASC
            """
        ).fetchall()

        recent_alerts = [
            dict(r)
            for r in conn.execute(
                """
                SELECT id, timestamp, host, rule_name, category, severity,
                       prompt_injection_detected, status
                FROM alerts
                ORDER BY timestamp DESC
                LIMIT 6
                """
            ).fetchall()
        ]

    return {
        "kpis": {
            "total_alerts": total_alerts,
            "open_incidents": open_incidents,
            "high_priority_incidents": high_priority_incidents,
            "pending_approvals": pending_approvals,
            "reviewed_incidents": reviewed_incidents,
            "resolved_incidents": resolved_incidents,
            "prompt_injections_blocked": injections_blocked,
        },
        "severity_distribution": [
            {"name": k, "value": v} for k, v in severity_map.items()
        ],
        "category_distribution": [
            {"category": r["category"], "count": r["count"]} for r in cat_rows
        ],
        "alert_timeline": [
            {"time": r["bucket"], "alerts": r["count"]} for r in timeline_rows
        ],
        "recent_alerts": recent_alerts,
    }
