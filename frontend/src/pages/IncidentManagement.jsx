import { useCallback, useEffect, useState } from "react";
import { ArrowRight, Download, Search } from "lucide-react";
import { sentinelApi } from "../api/sentinelApi";
import { getMitreLabel } from "../utils/mitre";
import SeverityBadge from "../components/common/SeverityBadge";
import StatusBadge from "../components/common/StatusBadge";
import SlaBadge from "../components/common/SlaBadge";
import EmptyState from "../components/common/EmptyState";
import LoadingSkeleton from "../components/common/LoadingSkeleton";

export default function IncidentManagement({ onSelectIncident, refreshKey }) {
  const [incidents, setIncidents] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [search, setSearch] = useState("");
  const [severity, setSeverity] = useState("ALL");
  const [status, setStatus] = useState("ALL");

  const loadIncidents = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const data = await sentinelApi.getIncidents({ search, severity, status });
      setIncidents(data.incidents || []);
    } catch (err) {
      setError(err.message || "Failed to load incidents.");
    } finally {
      setLoading(false);
    }
  }, [search, severity, status]);

  useEffect(() => {
    loadIncidents();
  }, [loadIncidents, refreshKey]);

  const handleExportHandoff = async () => {
    try {
      const bundle = await sentinelApi.exportShiftHandoff();
      const blob = new Blob([JSON.stringify(bundle, null, 2)], {
        type: "application/json",
      });
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = "sentinel-shift-handoff.json";
      a.click();
      URL.revokeObjectURL(url);
    } catch (err) {
      setError(err.message || "Failed to export shift handoff.");
    }
  };

  const criticalCount = incidents.filter((i) => i.severity === "CRITICAL").length;
  const highCount = incidents.filter((i) => i.severity === "HIGH").length;
  const pendingCount = incidents.filter((i) => i.status === "PENDING_APPROVAL").length;
  const resolvedCount = incidents.filter((i) => i.status === "RESOLVED").length;

  return (
    <div className="space-y-4">
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 text-xs font-mono">
        <button
          onClick={() => setSeverity(severity === "CRITICAL" ? "ALL" : "CRITICAL")}
          className="bg-soc-surface border border-red-500/30 rounded-lg px-3 py-2 flex items-center justify-between hover:bg-red-500/10 transition-colors"
        >
          <span className="text-red-300">CRITICAL</span>
          <strong className="text-red-400 tabular-nums">{criticalCount}</strong>
        </button>
        <button
          onClick={() => setSeverity(severity === "HIGH" ? "ALL" : "HIGH")}
          className="bg-soc-surface border border-orange-500/30 rounded-lg px-3 py-2 flex items-center justify-between hover:bg-orange-500/10 transition-colors"
        >
          <span className="text-orange-300">HIGH</span>
          <strong className="text-orange-400 tabular-nums">{highCount}</strong>
        </button>
        <button
          onClick={() => setStatus(status === "PENDING_APPROVAL" ? "ALL" : "PENDING_APPROVAL")}
          className="bg-soc-surface border border-amber-500/30 rounded-lg px-3 py-2 flex items-center justify-between hover:bg-amber-500/10 transition-colors"
        >
          <span className="text-amber-300">PENDING</span>
          <strong className="text-amber-400 tabular-nums">{pendingCount}</strong>
        </button>
        <button
          onClick={() => setStatus(status === "RESOLVED" ? "ALL" : "RESOLVED")}
          className="bg-soc-surface border border-emerald-500/30 rounded-lg px-3 py-2 flex items-center justify-between hover:bg-emerald-500/10 transition-colors"
        >
          <span className="text-emerald-300">RESOLVED</span>
          <strong className="text-emerald-400 tabular-nums">{resolvedCount}</strong>
        </button>
      </div>

      <div className="bg-soc-surface border border-soc-border rounded-lg p-3 flex flex-wrap items-center gap-3">
        <div className="relative flex-1 min-w-[220px]">
          <Search className="w-3.5 h-3.5 text-gray-400 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search by Incident ID, title, or category..."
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
          <option value="OPEN">OPEN</option>
          <option value="PENDING_APPROVAL">PENDING APPROVAL</option>
          <option value="RESOLVED">RESOLVED</option>
          <option value="DISMISSED">DISMISSED</option>
        </select>

        <button
          onClick={handleExportHandoff}
          disabled={incidents.length === 0}
          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md text-xs font-mono bg-soc-panel border border-soc-borderBright text-gray-200 hover:border-soc-cyan/50 hover:text-soc-cyan disabled:opacity-40 transition-colors"
        >
          <Download className="w-3.5 h-3.5" />
          Export Handoff
        </button>
      </div>

      {loading ? (
        <LoadingSkeleton rows={5} />
      ) : error ? (
        <EmptyState isError title="Failed to load incidents" description={error} onRetry={loadIncidents} />
      ) : incidents.length === 0 ? (
        <EmptyState
          title="No incidents found"
          description="Load synthetic alerts or adjust your filters to inspect correlated incidents."
        />
      ) : (
        <div className="bg-soc-surface border border-soc-border rounded-lg overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-soc-bg/80 text-[11px] font-mono uppercase text-gray-400 border-b border-soc-border">
                <tr>
                  <th className="px-4 py-2.5">Incident</th>
                  <th className="px-4 py-2.5">Severity</th>
                  <th className="px-4 py-2.5">Risk / Conf.</th>
                  <th className="px-4 py-2.5">Alerts</th>
                  <th className="px-4 py-2.5">Status</th>
                  <th className="px-4 py-2.5 text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-soc-border">
                {incidents.map((inc) => (
                  <tr
                    key={inc.id}
                    onClick={() => onSelectIncident(inc.id)}
                    className="hover:bg-soc-panel/70 cursor-pointer transition-colors"
                  >
                    <td className="px-4 py-2.5">
                      <div className="font-medium text-gray-100">{inc.title}</div>
                      <div className="text-[11px] font-mono text-gray-500 flex flex-wrap items-center gap-2 mt-0.5">
                        <span>{inc.id}</span>
                        <span className="px-1.5 py-0.2 rounded bg-soc-panel border border-soc-borderBright text-[10px] text-soc-cyan">
                          {getMitreLabel(inc.category)}
                        </span>
                      </div>
                    </td>
                    <td className="px-4 py-2.5">
                      <SeverityBadge severity={inc.severity} />
                    </td>
                    <td className="px-4 py-2.5 font-mono tabular-nums text-gray-300">
                      {inc.risk_score}/100 · {inc.confidence}%
                    </td>
                    <td className="px-4 py-2.5 font-mono tabular-nums text-soc-cyan">
                      {inc.alert_count}
                    </td>
                    <td className="px-4 py-2.5">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <StatusBadge status={inc.status} />
                        {inc.sla_target_minutes && (
                          <SlaBadge
                            targetMinutes={inc.sla_target_minutes}
                            status={inc.sla_status}
                          />
                        )}
                      </div>
                    </td>
                    <td className="px-4 py-2.5 text-right">
                      <span className="inline-flex items-center gap-1 text-xs font-mono text-soc-cyan">
                        Investigate <ArrowRight className="w-3.5 h-3.5" />
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
}
