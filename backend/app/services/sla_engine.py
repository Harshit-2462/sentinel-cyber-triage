"""Deterministic SOC response SLA calculation service."""

from datetime import datetime, timezone
from typing import Any

SLA_MINUTES_BY_SEVERITY = {
    "CRITICAL": 15,
    "HIGH": 60,
    "MEDIUM": 240,
    "LOW": 1440,
}


def _parse_utc(ts: str) -> datetime:
    cleaned = ts.replace("Z", "+00:00")
    dt = datetime.fromisoformat(cleaned)
    return dt if dt.tzinfo else dt.replace(tzinfo=timezone.utc)


def compute_incident_sla(
    *,
    severity: str,
    status: str,
    created_at: str,
    now_utc: datetime | None = None,
) -> dict[str, Any]:
    """Compute SLA target minutes, elapsed minutes, and SLA health state."""
    sev = severity.upper()
    target_minutes = SLA_MINUTES_BY_SEVERITY.get(sev, 240)
    upper_status = status.upper()

    if upper_status in {"RESOLVED", "DISMISSED"}:
        return {
            "sla_target_minutes": target_minutes,
            "sla_elapsed_minutes": 0,
            "sla_status": "MET",
        }

    current = now_utc or datetime.now(timezone.utc)
    created_dt = _parse_utc(created_at)
    elapsed = max(0, int((current - created_dt).total_seconds() // 60))

    if elapsed > target_minutes:
        sla_status = "BREACHED"
    elif elapsed >= int(target_minutes * 0.75):
        sla_status = "AT_RISK"
    else:
        sla_status = "ON_TRACK"

    return {
        "sla_target_minutes": target_minutes,
        "sla_elapsed_minutes": elapsed,
        "sla_status": sla_status,
    }
