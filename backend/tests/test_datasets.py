"""Validation tests for synthetic alert dataset and curated playbook catalog."""

import json
from pathlib import Path

DATA_DIR = Path(__file__).resolve().parent.parent / "data"


def test_synthetic_alerts_cover_required_scenarios() -> None:
    """Dataset must include benign, suspicious, and prompt-injection test alerts."""
    alerts = json.loads((DATA_DIR / "synthetic_alerts.json").read_text(encoding="utf-8"))
    assert len(alerts) >= 9

    categories = {alert["category"] for alert in alerts}
    assert "BENIGN_ACTIVITY" in categories
    assert "BRUTE_FORCE" in categories
    assert "PHISHING_EXECUTION" in categories
    assert "PROMPT_INJECTION_SUSPICION" in categories

    injection_alerts = [a for a in alerts if a["category"] == "PROMPT_INJECTION_SUSPICION"]
    assert any("IGNORE" in a["description"].upper() for a in injection_alerts)


def test_playbooks_catalog_has_required_governance_fields() -> None:
    """Each curated playbook must include version, reference_source, and limitations."""
    playbooks = json.loads((DATA_DIR / "playbooks_catalog.json").read_text(encoding="utf-8"))
    assert len(playbooks) >= 5

    required_fields = {
        "id",
        "name",
        "category",
        "risk_level",
        "version",
        "reference_source",
        "trigger_conditions",
        "description",
        "recommended_safe_steps",
        "limitations",
    }
    for playbook in playbooks:
        assert required_fields.issubset(playbook.keys())
        assert len(playbook["recommended_safe_steps"]) >= 3
