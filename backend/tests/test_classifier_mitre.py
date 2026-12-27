"""Tests for MITRE ATT&CK and OWASP tactic mapping in risk classification."""

from app.services.classifier import classify_incident, get_mitre_tactic


def test_mitre_tactic_mapping_covers_all_core_categories() -> None:
    """All core Sentinel categories must map to explicit MITRE/OWASP labels."""
    assert "TA0006" in get_mitre_tactic("BRUTE_FORCE")
    assert "TA0001" in get_mitre_tactic("PHISHING_EXECUTION")
    assert "TA0010" in get_mitre_tactic("DATA_EXFILTRATION")
    assert "LLM01" in get_mitre_tactic("PROMPT_INJECTION_SUSPICION")
    assert "Baseline" in get_mitre_tactic("BENIGN_ACTIVITY")


def test_classify_incident_includes_mitre_tactic_field() -> None:
    """classify_incident output must include the mapped mitre_tactic reference."""
    result = classify_incident(
        [
            {
                "category": "BRUTE_FORCE",
                "severity": "HIGH",
                "host": "prod-web-01",
                "username": "root",
                "prompt_injection_detected": 0,
            }
        ]
    )
    assert result["severity"] in {"HIGH", "CRITICAL"}
    assert "TA0006" in result["mitre_tactic"]
