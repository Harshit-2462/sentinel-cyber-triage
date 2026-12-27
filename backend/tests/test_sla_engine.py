"""Unit tests for deterministic SOC response SLA calculation."""

from datetime import datetime, timedelta, timezone

from app.services.sla_engine import compute_incident_sla


def test_sla_targets_and_states_by_severity() -> None:
    """CRITICAL=15m, HIGH=60m, and elapsed time transitions ON_TRACK -> AT_RISK -> BREACHED."""
    base = datetime(2026, 12, 27, 12, 0, 0, tzinfo=timezone.utc)
    created = base.strftime("%Y-%m-%dT%H:%M:%SZ")

    on_track = compute_incident_sla(
        severity="CRITICAL",
        status="OPEN",
        created_at=created,
        now_utc=base + timedelta(minutes=5),
    )
    assert on_track["sla_target_minutes"] == 15
    assert on_track["sla_status"] == "ON_TRACK"

    at_risk = compute_incident_sla(
        severity="CRITICAL",
        status="PENDING_APPROVAL",
        created_at=created,
        now_utc=base + timedelta(minutes=12),
    )
    assert at_risk["sla_status"] == "AT_RISK"

    breached = compute_incident_sla(
        severity="CRITICAL",
        status="OPEN",
        created_at=created,
        now_utc=base + timedelta(minutes=20),
    )
    assert breached["sla_status"] == "BREACHED"

    met = compute_incident_sla(
        severity="HIGH",
        status="RESOLVED",
        created_at=created,
        now_utc=base + timedelta(hours=5),
    )
    assert met["sla_status"] == "MET"
