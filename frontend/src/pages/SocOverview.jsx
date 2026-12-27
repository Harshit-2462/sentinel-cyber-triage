import {
  AlertOctagon,
  Bell,
  CheckCircle2,
  Clock,
  Layers,
  ShieldAlert,
} from "lucide-react";
import KpiCard from "../components/common/KpiCard";
import SeverityBadge from "../components/common/SeverityBadge";
import StatusBadge from "../components/common/StatusBadge";
import EmptyState from "../components/common/EmptyState";
import LoadingSkeleton from "../components/common/LoadingSkeleton";
import AlertTimelineChart from "../components/charts/AlertTimelineChart";
import SeverityBarChart from "../components/charts/SeverityBarChart";
import LiveTelemetryStream from "../components/triage/LiveTelemetryStream";

export default function SocOverview({
  overview,
  loading,
  error,
  onLoadSynthetic,
  onRetry,
  onNavigate,
}) {
  if (loading && !overview) {
    return <LoadingSkeleton rows={5} />;
  }

  if (error) {
    return (
      <EmptyState
        isError
        title="Unable to reach Sentinel Backend"
        description={error}
        onRetry={onRetry}
      />
    );
  }

  if (!overview || overview.kpis.total_alerts === 0) {
    return (
      <EmptyState
        title="No Synthetic Telemetry Loaded Yet"
        description="Load the curated synthetic security alerts dataset to run correlation, risk classification, playbook retrieval, and prompt-injection defence."
        actionLabel="Load Synthetic Alerts"
        onAction={onLoadSynthetic}
      />
    );
  }

  const { kpis, severity_distribution, category_distribution, alert_timeline, recent_alerts } =
    overview;

  return (
    <div className="space-y-5">
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3">
        <KpiCard
          label="Total Alerts"
          value={kpis.total_alerts}
          subtext="Synthetic ingested"
          icon={Bell}
          accent="cyan"
          onClick={() => onNavigate("alerts")}
        />
        <KpiCard
          label="Open Incidents"
          value={kpis.open_incidents}
          subtext="Awaiting triage/review"
          icon={Layers}
          accent="amber"
          onClick={() => onNavigate("incidents")}
        />
        <KpiCard
          label="High Priority"
          value={kpis.high_priority_incidents}
          subtext="HIGH & CRITICAL"
          icon={AlertOctagon}
          accent="red"
          onClick={() => onNavigate("incidents")}
        />
        <KpiCard
          label="Pending Approvals"
          value={kpis.pending_approvals}
          subtext="Human gate active"
          icon={Clock}
          accent="amber"
          onClick={() => onNavigate("approvals")}
        />
        <KpiCard
          label="Reviewed / Resolved"
          value={`${kpis.reviewed_incidents} / ${kpis.resolved_incidents}`}
          subtext="Human decisions"
          icon={CheckCircle2}
          accent="emerald"
          onClick={() => onNavigate("reports")}
        />
      </div>

      {kpis.prompt_injections_blocked > 0 && (
        <div className="bg-soc-surface border border-soc-cyan/30 rounded-lg px-4 py-3 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2.5 text-xs">
            <ShieldAlert className="w-4 h-4 text-soc-cyan shrink-0" />
            <span className="text-gray-200">
              <strong className="text-soc-cyan font-mono">
                {kpis.prompt_injections_blocked}
              </strong>{" "}
              untrusted prompt-injection attempt(s) detected and quarantined in alert payloads — agent permissions remained read-only.
            </span>
          </div>
          <button
            onClick={() => onNavigate("audit")}
            className="text-xs font-mono text-soc-cyan hover:underline"
          >
            Inspect Audit Trail →
          </button>
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <AlertTimelineChart data={alert_timeline} />
        <SeverityBarChart data={severity_distribution} />
      </div>

      <LiveTelemetryStream
        alerts={recent_alerts}
        onOpenAlerts={() => onNavigate("alerts")}
      />

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
        <div className="bg-soc-surface border border-soc-border rounded-lg p-4">
          <h2 className="text-xs font-mono uppercase tracking-wider text-gray-300 mb-3">
            Incident Categories
          </h2>
          <div className="space-y-2">
            {category_distribution.map((cat) => (
              <div
                key={cat.category}
                className="flex items-center justify-between px-3 py-2 rounded bg-soc-bg border border-soc-border text-xs"
              >
                <span className="font-mono text-gray-300 truncate">
                  {cat.category}
                </span>
                <span className="font-mono font-semibold text-soc-cyan tabular-nums">
                  {cat.count}
                </span>
              </div>
            ))}
          </div>
        </div>

        <div className="lg:col-span-2 bg-soc-surface border border-soc-border rounded-lg overflow-hidden">
          <div className="px-4 py-3 border-b border-soc-border flex items-center justify-between">
            <h2 className="text-xs font-mono uppercase tracking-wider text-gray-300">
              Recent Alert Activity
            </h2>
            <button
              onClick={() => onNavigate("alerts")}
              className="text-xs font-mono text-soc-cyan hover:underline"
            >
              View All Alerts →
            </button>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-soc-bg/70 text-[11px] font-mono uppercase text-gray-400 border-b border-soc-border">
                <tr>
                  <th className="px-4 py-2.5">Alert</th>
                  <th className="px-4 py-2.5">Host</th>
                  <th className="px-4 py-2.5">Severity</th>
                  <th className="px-4 py-2.5">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-soc-border">
                {recent_alerts.map((alert) => (
                  <tr key={alert.id} className="hover:bg-soc-panel/60 transition-colors">
                    <td className="px-4 py-2.5">
                      <div className="font-medium text-gray-200 flex items-center gap-2">
                        <span>{alert.rule_name}</span>
                        {Boolean(alert.prompt_injection_detected) && (
                          <span className="px-1.5 py-0.5 text-[10px] font-mono rounded bg-red-500/15 text-red-400 border border-red-500/30">
                            INJECTION GUARDED
                          </span>
                        )}
                      </div>
                      <div className="text-[11px] font-mono text-gray-500 tabular-nums">
                        {alert.id} · {alert.timestamp}
                      </div>
                    </td>
                    <td className="px-4 py-2.5 font-mono text-gray-300">
                      {alert.host}
                    </td>
                    <td className="px-4 py-2.5">
                      <SeverityBadge severity={alert.severity} />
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
      </div>
    </div>
  );
}
