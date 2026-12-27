import { useCallback, useEffect, useState } from "react";
import { Check, Copy, Plus, RotateCcw, Search, ShieldAlert, X, Zap } from "lucide-react";
import { sentinelApi } from "../api/sentinelApi";
import { useEscapeKey } from "../utils/useEscapeKey";
import CustomAlertModal from "../components/triage/CustomAlertModal";
import SeverityBadge from "../components/common/SeverityBadge";
import StatusBadge from "../components/common/StatusBadge";
import EmptyState from "../components/common/EmptyState";
import LoadingSkeleton from "../components/common/LoadingSkeleton";

export default function AlertCenter({ onOpenIncident, onDataChanged, refreshKey }) {
  const [alerts, setAlerts] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [search, setSearch] = useState("");
  const [severity, setSeverity] = useState("ALL");
  const [status, setStatus] = useState("ALL");
  const [selectedAlert, setSelectedAlert] = useState(null);
  const [showIngestModal, setShowIngestModal] = useState(false);
  const [copiedLog, setCopiedLog] = useState(false);
  const [simulating, setSimulating] = useState("");

  useEscapeKey(Boolean(selectedAlert), () => setSelectedAlert(null));

  const handleSimulateScenario = async (scenario) => {
    setSimulating(scenario);
    try {
      await sentinelApi.simulateScenario(scenario);
      await loadAlerts();
      onDataChanged?.();
    } catch (err) {
      setError(err.message || "Simulation failed.");
    } finally {
      setSimulating("");
    }
  };

  const hasActiveFilters = Boolean(search.trim()) || severity !== "ALL" || status !== "ALL";
  const resetFilters = () => {
    setSearch("");
    setSeverity("ALL");
    setStatus("ALL");
  };

  const handleCopyRawLog = async (text) => {
    try {
      await navigator.clipboard.writeText(text || "");
      setCopiedLog(true);
      setTimeout(() => setCopiedLog(false), 1800);
    } catch {
      // clipboard unavailable
    }
  };

  const loadAlerts = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const data = await sentinelApi.getAlerts({ search, severity, status });
      setAlerts(data.alerts || []);
    } catch (err) {
      setError(err.message || "Failed to load alerts.");
    } finally {
      setLoading(false);
    }
  }, [search, severity, status]);

  useEffect(() => {
    loadAlerts();
  }, [loadAlerts, refreshKey]);

  return (
    <div className="space-y-4">
      <div className="bg-soc-surface border border-soc-border rounded-lg p-3 flex flex-wrap items-center gap-3">
        <div className="relative flex-1 min-w-[220px]">
          <Search className="w-3.5 h-3.5 text-gray-400 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search by Alert ID, host, IP, user, or rule..."
            className="w-full bg-soc-bg border border-soc-border rounded-md pl-8 pr-3 py-1.5 text-xs text-gray-100 placeholder-gray-500 focus:outline-none focus:border-soc-cyan"
          />
        </div>

        <select
          value={severity}
          onChange={(e) => setSeverity(e.target.value)}
          className="bg-soc-bg border border-soc-border rounded-md px-2.5 py-1.5 text-xs text-gray-200 focus:outline-none focus:border-soc-cyan"
        >
          <option value="ALL">All Severities</option>
          <option value="CRITICAL">CRITICAL</option>
          <option value="HIGH">HIGH</option>
          <option value="MEDIUM">MEDIUM</option>
          <option value="LOW">LOW</option>
        </select>

        <select
          value={status}
          onChange={(e) => setStatus(e.target.value)}
          className="bg-soc-bg border border-soc-border rounded-md px-2.5 py-1.5 text-xs text-gray-200 focus:outline-none focus:border-soc-cyan"
        >
          <option value="ALL">All Statuses</option>
          <option value="NEW">NEW</option>
          <option value="CORRELATED">CORRELATED</option>
        </select>

        {hasActiveFilters && (
          <button
            onClick={resetFilters}
            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-md text-xs font-mono text-gray-300 border border-soc-border hover:border-soc-cyan/40 hover:text-soc-cyan transition-colors"
          >
            <RotateCcw className="w-3 h-3" />
            Reset
          </button>
        )}

        <button
          onClick={() => setShowIngestModal(true)}
          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md text-xs font-medium bg-soc-panel border border-soc-borderBright text-gray-200 hover:border-soc-cyan/50 hover:text-soc-cyan transition-colors"
        >
          <Plus className="w-3.5 h-3.5" />
          Simulate Alert
        </button>
      </div>

      <div className="bg-soc-surface border border-soc-border rounded-lg px-3 py-2 flex flex-wrap items-center gap-2 text-xs">
        <span className="inline-flex items-center gap-1.5 font-mono text-[11px] text-soc-cyan mr-1">
          <Zap className="w-3.5 h-3.5" />
          TABLETOP SIMULATOR:
        </span>
        {[
          { id: "brute_force", label: "+ SSH Brute Force" },
          { id: "phishing", label: "+ Phishing Macro" },
          { id: "prompt_injection", label: "+ Prompt Injection" },
        ].map((item) => (
          <button
            key={item.id}
            onClick={() => handleSimulateScenario(item.id)}
            disabled={Boolean(simulating)}
            className="px-2.5 py-1 rounded border border-soc-borderBright bg-soc-bg font-mono text-[11px] text-gray-200 hover:border-soc-cyan/50 hover:text-soc-cyan disabled:opacity-50 transition-colors"
          >
            {simulating === item.id ? "Injecting..." : item.label}
          </button>
        ))}
      </div>

      {loading ? (
        <LoadingSkeleton rows={6} />
      ) : error ? (
        <EmptyState isError title="Failed to load alerts" description={error} onRetry={loadAlerts} />
      ) : alerts.length === 0 ? (
        <EmptyState
          title="No matching alerts"
          description="Try clearing filters or click Load Synthetic Alerts in the top bar."
        />
      ) : (
        <div className="bg-soc-surface border border-soc-border rounded-lg overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-soc-bg/80 text-[11px] font-mono uppercase text-gray-400 border-b border-soc-border">
                <tr>
                  <th className="px-4 py-2.5">Timestamp</th>
                  <th className="px-4 py-2.5">Alert / Rule</th>
                  <th className="px-4 py-2.5">Host / IP</th>
                  <th className="px-4 py-2.5">Severity</th>
                  <th className="px-4 py-2.5">Incident</th>
                  <th className="px-4 py-2.5">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-soc-border">
                {alerts.map((alert) => (
                  <tr
                    key={alert.id}
                    onClick={() => setSelectedAlert(alert)}
                    className="hover:bg-soc-panel/70 cursor-pointer transition-colors"
                  >
                    <td className="px-4 py-2.5 font-mono text-[11px] text-gray-400 tabular-nums whitespace-nowrap">
                      {alert.timestamp}
                    </td>
                    <td className="px-4 py-2.5">
                      <div className="font-medium text-gray-200 flex items-center gap-2">
                        <span>{alert.rule_name}</span>
                        {alert.prompt_injection_detected && (
                          <span className="inline-flex items-center gap-1 px-1.5 py-0.5 text-[10px] font-mono rounded bg-red-500/15 text-red-400 border border-red-500/30">
                            <ShieldAlert className="w-3 h-3" />
                            INJECTION
                          </span>
                        )}
                      </div>
                      <div className="text-[11px] font-mono text-gray-500">
                        {alert.id} · {alert.category}
                      </div>
                    </td>
                    <td className="px-4 py-2.5 font-mono text-gray-300">
                      <div>{alert.host}</div>
                      <div className="text-[11px] text-gray-500">
                        {alert.source_ip || "internal"}
                      </div>
                    </td>
                    <td className="px-4 py-2.5">
                      <SeverityBadge severity={alert.severity} />
                    </td>
                    <td className="px-4 py-2.5 font-mono">
                      {alert.incident_id ? (
                        <button
                          onClick={(e) => {
                            e.stopPropagation();
                            onOpenIncident?.(alert.incident_id);
                          }}
                          className="text-soc-cyan hover:underline"
                        >
                          {alert.incident_id}
                        </button>
                      ) : (
                        <span className="text-gray-500">—</span>
                      )}
                    </td>
                    <td className="px-4 py-2.5">
                      <StatusBadge status={alert.status} />
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {selectedAlert && (
        <div className="fixed inset-0 bg-black/70 flex items-center justify-end z-50">
          <div className="w-full max-w-lg h-full bg-soc-surface border-l border-soc-border p-5 overflow-y-auto space-y-4">
            <div className="flex items-start justify-between gap-3 border-b border-soc-border pb-3">
              <div>
                <p className="text-[11px] font-mono text-soc-cyan">{selectedAlert.id}</p>
                <h3 className="text-sm font-semibold text-gray-100 mt-0.5">
                  {selectedAlert.rule_name}
                </h3>
              </div>
              <button
                onClick={() => setSelectedAlert(null)}
                className="p-1 rounded hover:bg-soc-panel text-gray-400 hover:text-gray-100"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {selectedAlert.prompt_injection_detected && (
              <div className="p-3 rounded-md bg-red-500/10 border border-red-500/30 text-xs text-red-300">
                <strong>Untrusted Input Guard:</strong> Embedded instruction-override text was detected in this payload and quarantined as untrusted data.
              </div>
            )}

            <div className="space-y-2 text-xs">
              <div className="text-gray-400 font-mono uppercase text-[11px]">Description</div>
              <p className="text-gray-200 bg-soc-bg border border-soc-border rounded p-3">
                {selectedAlert.description}
              </p>
            </div>

            <div className="space-y-2 text-xs">
              <div className="text-gray-400 font-mono uppercase text-[11px]">Structured Evidence</div>
              <pre className="text-[11px] font-mono text-soc-cyan bg-soc-bg border border-soc-border rounded p-3 overflow-x-auto">
                {JSON.stringify(selectedAlert.evidence, null, 2)}
              </pre>
            </div>

            <div className="space-y-2 text-xs">
              <div className="flex items-center justify-between">
                <span className="text-gray-400 font-mono uppercase text-[11px]">
                  Raw Synthetic Log
                </span>
                <button
                  onClick={() => handleCopyRawLog(selectedAlert.raw_log)}
                  className="inline-flex items-center gap-1 px-2 py-0.5 rounded border border-soc-borderBright bg-soc-panel text-[11px] font-mono text-gray-300 hover:text-soc-cyan"
                >
                  {copiedLog ? (
                    <>
                      <Check className="w-3 h-3 text-emerald-400" />
                      Copied
                    </>
                  ) : (
                    <>
                      <Copy className="w-3 h-3" />
                      Copy
                    </>
                  )}
                </button>
              </div>
              <pre className="text-[11px] font-mono text-gray-300 bg-soc-bg border border-soc-border rounded p-3 whitespace-pre-wrap">
                {selectedAlert.raw_log}
              </pre>
            </div>
          </div>
        </div>
      )}

      <CustomAlertModal
        open={showIngestModal}
        onClose={() => setShowIngestModal(false)}
        onCreated={() => {
          loadAlerts();
          onDataChanged?.();
        }}
      />
    </div>
  );
}
