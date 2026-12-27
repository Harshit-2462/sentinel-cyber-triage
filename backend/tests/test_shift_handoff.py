"""Tests for SOC shift-handoff export bundle endpoint."""

from fastapi.testclient import TestClient


def test_export_shift_handoff_bundle_includes_incidents_and_injection_count(
    client: TestClient,
) -> None:
    """GET /api/incidents/export/all must return consolidated shift-handoff JSON."""
    client.post("/api/alerts/load-synthetic")
    resp = client.get("/api/incidents/export/all")
    assert resp.status_code == 200
    data = resp.json()
    assert data["bundle_type"] == "sentinel_soc_shift_handoff"
    assert data["total_incidents"] == 6
    assert data["prompt_injections_quarantined"] == 1
    assert len(data["incidents"]) == 6
