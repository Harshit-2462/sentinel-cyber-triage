const MITRE_MAP = {
  BRUTE_FORCE: "TA0006 · Credential Access",
  PHISHING_EXECUTION: "TA0001/02 · Phishing & Execution",
  DATA_EXFILTRATION: "TA0010 · DNS Exfiltration",
  PROMPT_INJECTION_SUSPICION: "OWASP LLM01 · Prompt Injection",
  BENIGN_ACTIVITY: "Baseline · Verified Benign",
};

export function getMitreLabel(category) {
  return MITRE_MAP[(category || "").toUpperCase()] || "General Anomaly";
}
