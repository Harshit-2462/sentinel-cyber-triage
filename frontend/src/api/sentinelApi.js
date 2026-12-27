const API_BASE = (import.meta.env.VITE_API_BASE_URL || "").replace(/\/$/, "");

async function request(path, options = {}) {
  const response = await fetch(`${API_BASE}${path}`, {
    headers: {
      "Content-Type": "application/json",
      ...(options.headers || {}),
    },
    ...options,
  });

  if (!response.ok) {
    let detail = `Request failed (${response.status})`;
    try {
      const payload = await response.json();
      if (payload?.detail) detail = payload.detail;
    } catch {
      // keep status message
    }
    throw new Error(detail);
  }

  return response.json();
}

export const sentinelApi = {
  getHealth: () => request("/api/health"),
  getOverview: () => request("/api/overview"),

  getAlerts: (params = {}) => {
    const query = new URLSearchParams(
      Object.entries(params).filter(([, v]) => v !== undefined && v !== "" && v !== "ALL")
    ).toString();
    return request(`/api/alerts${query ? `?${query}` : ""}`);
  },
  ingestAlert: (payload) =>
    request("/api/alerts", { method: "POST", body: JSON.stringify(payload) }),
  loadSyntheticBatch: () =>
    request("/api/alerts/load-synthetic", { method: "POST" }),
  resetDemo: () =>
    request("/api/alerts/reset-demo", { method: "POST" }),
  simulateScenario: (scenario) =>
    request(`/api/alerts/simulate-scenario?scenario=${encodeURIComponent(scenario)}`, {
      method: "POST",
    }),

  getIncidents: (params = {}) => {
    const query = new URLSearchParams(
      Object.entries(params).filter(([, v]) => v !== undefined && v !== "" && v !== "ALL")
    ).toString();
    return request(`/api/incidents${query ? `?${query}` : ""}`);
  },
  getIncidentDetail: (id) => request(`/api/incidents/${id}`),
  getIncidentIocs: (id) => request(`/api/incidents/${id}/iocs`),
  getIncidentReport: (id) => request(`/api/incidents/${id}/report`),
  exportShiftHandoff: () => request("/api/incidents/export/all"),

  getTriageRecommendation: (incidentId) => request(`/api/triage/${incidentId}`),
  createReviewTicket: (incidentId) =>
    request(`/api/triage/${incidentId}/ticket`, { method: "POST" }),
  checkInjectionPayload: (payload) =>
    request("/api/triage/check-injection", {
      method: "POST",
      body: JSON.stringify({ payload }),
    }),

  getPlaybooks: () => request("/api/playbooks"),

  getApprovals: (status = "ALL") =>
    request(`/api/approvals${status && status !== "ALL" ? `?status=${status}` : ""}`),
  decideApproval: (ticketId, payload) =>
    request(`/api/approvals/${ticketId}/decide`, {
      method: "POST",
      body: JSON.stringify(payload),
    }),

  getAuditLogs: (action = "ALL") =>
    request(`/api/audit${action && action !== "ALL" ? `?action=${action}` : ""}`),
  verifyAuditChain: () => request("/api/audit/verify"),
};
