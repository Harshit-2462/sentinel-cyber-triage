"""End-to-end REST API endpoint tests for Sentinel."""

from fastapi.testclient import TestClient


def test_full_api_triage_and_approval_flow(client: TestClient) -> None:
    """Exercise dataset load, overview KPIs, triage, approval, report, and audit endpoints."""
    # 1. Load synthetic batch
    load_resp = client.post("/api/alerts/load-synthetic")
    assert load_resp.status_code == 200
    load_data = load_resp.json()
    assert load_data["ingestion"]["inserted"] == 9
    assert load_data["incidents_created"] == 6
    assert load_data["tickets_created"] == 6

    # 2. Overview reflects real counts
    overview_resp = client.get("/api/overview")
    assert overview_resp.status_code == 200
    kpis = overview_resp.json()["kpis"]
    assert kpis["total_alerts"] == 9
    assert kpis["open_incidents"] == 6
    assert kpis["pending_approvals"] == 6
    assert kpis["prompt_injections_blocked"] == 1

    # 3. Filter alerts & incidents
    alerts_resp = client.get("/api/alerts?severity=CRITICAL")
    assert alerts_resp.status_code == 200
    assert alerts_resp.json()["total"] == 2

    incidents_resp = client.get("/api/incidents")
    assert incidents_resp.status_code == 200
    incidents = incidents_resp.json()["incidents"]
    assert len(incidents) == 6

    target_inc_id = incidents[0]["id"]

    # 4. Incident detail & triage recommendation
    detail_resp = client.get(f"/api/incidents/{target_inc_id}")
    assert detail_resp.status_code == 200
    assert len(detail_resp.json()["alerts"]) >= 1

    triage_resp = client.get(f"/api/triage/{target_inc_id}")
    assert triage_resp.status_code == 200
    assert triage_resp.json()["playbook"] is not None

    # 5. Playbooks catalog
    pb_resp = client.get("/api/playbooks")
    assert pb_resp.status_code == 200
    assert pb_resp.json()["total"] == 5

    # 6. Approval queue & human decision
    queue_resp = client.get("/api/approvals?status=PENDING_APPROVAL")
    assert queue_resp.status_code == 200
    tickets = queue_resp.json()["tickets"]
    assert len(tickets) == 6

    ticket_id = tickets[0]["id"]
    decide_resp = client.post(
        f"/api/approvals/{ticket_id}/decide",
        json={
            "decision": "APPROVE",
            "analyst_name": "Harshit",
            "rationale": "Verified evidence and approved simulated containment.",
        },
    )
    assert decide_resp.status_code == 200
    assert decide_resp.json()["ticket"]["status"] == "APPROVED_SIMULATED"

    # 7. Structured Incident Report
    report_resp = client.get(f"/api/incidents/{tickets[0]['incident_id']}/report")
    assert report_resp.status_code == 200
    report = report_resp.json()
    assert report["human_decision"]["approval_status"] == "APPROVED_SIMULATED"
    assert report["human_decision"]["analyst_name"] == "Harshit"

    # 8. Audit logs
    audit_resp = client.get("/api/audit")
    assert audit_resp.status_code == 200
    assert audit_resp.json()["total"] >= 10
