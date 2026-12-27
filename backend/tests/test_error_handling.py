"""API error-handling and boundary validation tests."""

from fastapi.testclient import TestClient


def test_missing_incident_returns_404(client: TestClient) -> None:
    """Requesting details, triage, or report for an unknown incident must return 404."""
    assert client.get("/api/incidents/INC-DOES-NOT-EXIST").status_code == 404
    assert client.get("/api/incidents/INC-DOES-NOT-EXIST/report").status_code == 404
    assert client.get("/api/triage/INC-DOES-NOT-EXIST").status_code == 404


def test_invalid_approval_decision_returns_400(client: TestClient) -> None:
    """Submitting an unsupported decision or missing ticket must return 400/404."""
    client.post("/api/alerts/load-synthetic")
    tickets = client.get("/api/approvals").json()["tickets"]
    ticket_id = tickets[0]["id"]

    bad_resp = client.post(
        f"/api/approvals/{ticket_id}/decide",
        json={
            "decision": "AUTO_BLOCK_NOW",
            "analyst_name": "Harshit",
            "rationale": "Testing invalid decision",
        },
    )
    assert bad_resp.status_code == 400

    missing_resp = client.post(
        "/api/approvals/TKT-NONE/decide",
        json={
            "decision": "APPROVE",
            "analyst_name": "Harshit",
            "rationale": "Missing ticket",
        },
    )
    assert missing_resp.status_code == 404
