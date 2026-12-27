"""API tests for incident SLA target and status fields."""

from fastapi.testclient import TestClient


def test_incidents_endpoints_include_sla_fields(client: TestClient) -> None:
    """GET /api/incidents and /api/incidents/{id} must include sla_target_minutes and sla_status."""
    client.post("/api/alerts/load-synthetic")
    incidents = client.get("/api/incidents").json()["incidents"]
    assert len(incidents) == 6

    critical_inc = next(i for i in incidents if i["severity"] == "CRITICAL")
    assert critical_inc["sla_target_minutes"] == 15
    assert critical_inc["sla_status"] in {"ON_TRACK", "AT_RISK", "BREACHED", "MET"}

    detail = client.get(f"/api/incidents/{critical_inc['id']}").json()["incident"]
    assert detail["sla_target_minutes"] == 15
