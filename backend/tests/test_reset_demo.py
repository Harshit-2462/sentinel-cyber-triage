"""Tests for POST /api/alerts/reset-demo replay workflow."""

from fastapi.testclient import TestClient


def test_reset_demo_clears_telemetry_and_allows_clean_replay(client: TestClient) -> None:
    """Resetting demo state must clear alerts/incidents/audit while preserving playbooks."""
    load_1 = client.post("/api/alerts/load-synthetic")
    assert load_1.status_code == 200
    assert load_1.json()["ingestion"]["inserted"] == 9

    reset_resp = client.post("/api/alerts/reset-demo")
    assert reset_resp.status_code == 200
    assert reset_resp.json()["reset"] is True

    overview = client.get("/api/overview").json()["kpis"]
    assert overview["total_alerts"] == 0
    assert overview["open_incidents"] == 0

    playbooks = client.get("/api/playbooks").json()
    assert playbooks["total"] == 5

    load_2 = client.post("/api/alerts/load-synthetic")
    assert load_2.status_code == 200
    assert load_2.json()["ingestion"]["inserted"] == 9
