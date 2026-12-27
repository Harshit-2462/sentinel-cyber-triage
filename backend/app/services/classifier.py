"""Explainable risk classification engine for correlated incidents."""

from typing import Any

SEVERITY_BASE_SCORE = {
    "LOW": 15,
    "MEDIUM": 45,
    "HIGH": 70,
    "CRITICAL": 90,
}

SEVERITY_RANK = {"LOW": 1, "MEDIUM": 2, "HIGH": 3, "CRITICAL": 4}
PRIVILEGED_USERS = {"root", "admin", "administrator", "deploy", "postgres", "svc-api"}
CRITICAL_HOST_PREFIXES = ("prod-", "db-", "auth-", "vpn-")

MITRE_TACTIC_MAP = {
    "BRUTE_FORCE": "TA0006 · Credential Access (T1110)",
    "PHISHING_EXECUTION": "TA0001/TA0002 · Initial Access & Execution (T1566)",
    "DATA_EXFILTRATION": "TA0010 · Exfiltration Over DNS (T1048.003)",
    "PROMPT_INJECTION_SUSPICION": "OWASP LLM01 · Prompt Injection & Credential Access",
    "BENIGN_ACTIVITY": "Baseline · Verified Operational Activity",
}


def get_mitre_tactic(category: str) -> str:
    """Map an incident category to its MITRE ATT&CK or OWASP reference label."""
    return MITRE_TACTIC_MAP.get(category.upper(), "TA0000 · General Security Anomaly")


def _score_to_severity(score: int) -> str:
    if score >= 85:
        return "CRITICAL"
    if score >= 65:
        return "HIGH"
    if score >= 40:
        return "MEDIUM"
    return "LOW"


def classify_incident(alerts: list[dict[str, Any]]) -> dict[str, Any]:
    """Compute explainable severity, risk score, confidence, and evidence factors."""
    if not alerts:
        return {
            "severity": "LOW",
            "risk_score": 0,
            "confidence": 0,
            "factors": ["No alerts available for classification."],
            "explanation": "No alert evidence was provided.",
        }

    highest_alert_sev = max(
        (str(a.get("severity", "MEDIUM")).upper() for a in alerts),
        key=lambda s: SEVERITY_RANK.get(s, 2),
    )
    score = SEVERITY_BASE_SCORE.get(highest_alert_sev, 45)
    confidence = 72
    factors: list[str] = [
        f"Base risk from highest constituent alert severity ({highest_alert_sev}): +{score} pts."
    ]

    if len(alerts) > 1:
        correlation_bonus = min(15, (len(alerts) - 1) * 5)
        score += correlation_bonus
        confidence += min(20, (len(alerts) - 1) * 8)
        factors.append(
            f"Multi-alert correlation ({len(alerts)} related events): +{correlation_bonus} risk pts, higher confidence."
        )

    users = {str(a.get("username") or "").lower() for a in alerts if a.get("username")}
    priv_hits = sorted(users & PRIVILEGED_USERS)
    if priv_hits:
        score += 8
        factors.append(
            f"Privileged account involvement ({', '.join(priv_hits)}): +8 pts."
        )

    hosts = {str(a.get("host") or "").lower() for a in alerts if a.get("host")}
    if any(h.startswith(CRITICAL_HOST_PREFIXES) for h in hosts):
        score += 6
        factors.append(
            f"Production or sensitive infrastructure host targeted ({', '.join(sorted(hosts))}): +6 pts."
        )

    has_injection = any(int(a.get("prompt_injection_detected", 0)) == 1 for a in alerts)
    if has_injection:
        score = max(score + 10, 75)
        confidence = max(confidence, 90)
        factors.append(
            "Untrusted prompt-injection pattern detected in payload; enforced minimum HIGH severity floor (+10 pts, immune to payload downgrade)."
        )

    categories = {str(a.get("category", "")).upper() for a in alerts}
    if categories == {"BENIGN_ACTIVITY"} and not has_injection:
        score = min(score, 25)
        confidence = max(confidence, 85)
        factors.append("All alerts match verified benign activity baseline; capped at LOW risk.")

    final_score = max(0, min(100, score))
    final_confidence = max(0, min(99, confidence))
    final_severity = _score_to_severity(final_score)
    primary_cat = str(alerts[0].get("category", "")).upper()

    explanation = " ".join(factors)
    return {
        "severity": final_severity,
        "risk_score": final_score,
        "confidence": final_confidence,
        "mitre_tactic": get_mitre_tactic(primary_cat),
        "factors": factors,
        "explanation": explanation,
    }
