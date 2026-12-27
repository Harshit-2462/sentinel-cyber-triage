import { useCallback, useEffect, useState } from "react";
import { Check, Copy, Download, FileText, Printer } from "lucide-react";
import { sentinelApi } from "../api/sentinelApi";
import SeverityBadge from "../components/common/SeverityBadge";
import StatusBadge from "../components/common/StatusBadge";
import EmptyState from "../components/common/EmptyState";
import LoadingSkeleton from "../components/common/LoadingSkeleton";

function triggerDownload(filename, content, mimeType) {
  const blob = new Blob([content], { type: mimeType });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  a.click();
  URL.revokeObjectURL(url);
}

function reportToMarkdown(report) {
  return [
    `# Sentinel Incident Report — ${report.incident_id}`,
    `**Title:** ${report.title}`,
    `**Severity:** ${report.risk_assessment.severity} (Score: ${report.risk_assessment.risk_score}/100, Confidence: ${report.risk_assessment.confidence}%)`,
    `**Final Status:** ${report.final_review_status}`,
    "",
    "## Summary",
    report.summary,
    "",
    "## Risk Assessment",
    report.risk_assessment.explanation,
    "",
    "## Evidence",
    ...report.evidence.map((e) => `- ${e}`),
    "",
    "## Timeline",
    ...report.timeline.map(
      (t) => `- [${t.timestamp}] ${t.alert_id}: ${t.rule_name} (${t.severity}) on ${t.host}`
    ),
    "",
    "## Retrieved Playbook",
    report.retrieved_playbook
      ? `${report.retrieved_playbook.id} — ${report.retrieved_playbook.name} (v${report.retrieved_playbook.version})`
      : "None",
    "",
    "## Agent Recommendation",
    `- Action: ${report.agent_recommendation.recommended_action}`,
    `- Uncertainty: ${report.agent_recommendation.uncertainty}`,
    "",
    "## Human Decision",
    `- Status: ${report.human_decision.approval_status}`,
    `- Analyst: ${report.human_decision.analyst_name || "Pending"}`,
    `- Rationale: ${report.human_decision.rationale || "Pending"}`,
    `- Decided At: ${report.human_decision.decided_at || "Pending"}`,
  ].join("\n");
}

export default function IncidentReports({
  selectedIncidentId,
  onSelectIncident,
  refreshKey,
}) {
  const [incidents, setIncidents] = useState([]);
  const [report, setReport] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [copiedReport, setCopiedReport] = useState(false);

  const handleCopyMarkdown = async () => {
    if (!report) return;
    try {
      await navigator.clipboard.writeText(reportToMarkdown(report));
      setCopiedReport(true);
      setTimeout(() => setCopiedReport(false), 1800);
    } catch {
      // clipboard unavailable
    }
  };

  const loadIncidents = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const data = await sentinelApi.getIncidents();
      const list = data.incidents || [];
      setIncidents(list);
      if (!selectedIncidentId && list.length > 0) {
        onSelectIncident?.(list[0].id);
      }
    } catch (err) {
      setError(err.message || "Failed to load incidents.");
    } finally {
      setLoading(false);
    }
  }, [selectedIncidentId, onSelectIncident]);

  useEffect(() => {
    loadIncidents();
  }, [loadIncidents, refreshKey]);

  useEffect(() => {
    if (!selectedIncidentId) return;
    let active = true;
    sentinelApi
      .getIncidentReport(selectedIncidentId)
      .then((data) => {
        if (active) setReport(data);
      })
      .catch((err) => {
        if (active) setError(err.message || "Failed to load report.");
      });
    return () => {
      active = false;
    };
  }, [selectedIncidentId, refreshKey]);

  if (loading) return <LoadingSkeleton rows={5} />;
  if (error) {
    return (
      <EmptyState isError title="Unable to load reports" description={error} onRetry={loadIncidents} />
    );
  }
  if (incidents.length === 0) {
    return (
      <EmptyState
        title="No Incident Reports Available"
        description="Load synthetic alerts to generate structured, exportable incident reports."
      />
    );
  }

  return (
    <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
      <div className="bg-soc-surface border border-soc-border rounded-lg p-3 space-y-2 h-fit">
        <div className="text-[11px] font-mono uppercase tracking-wider text-gray-400 px-1">
          Select Report ({incidents.length})
        </div>
        <div className="space-y-1.5 max-h-[540px] overflow-y-auto">
          {incidents.map((inc) => (
            <button
              key={inc.id}
              onClick={() => onSelectIncident?.(inc.id)}
              className={`w-full text-left p-2.5 rounded-md border transition-colors ${
                inc.id === selectedIncidentId
                  ? "bg-soc-cyan/10 border-soc-cyan/40"
                  : "bg-soc-bg border-soc-border hover:border-soc-borderBright"
              }`}
            >
              <div className="flex items-center justify-between gap-2">
                <span className="font-mono text-[11px] text-soc-cyan">{inc.id}</span>
                <StatusBadge status={inc.status} />
              </div>
              <div className="text-xs font-medium text-gray-200 mt-1 truncate">
                {inc.title}
              </div>
            </button>
          ))}
        </div>
      </div>

      <div className="lg:col-span-2">
        {!report ? (
          <LoadingSkeleton rows={4} />
        ) : (
          <div className="bg-soc-surface border border-soc-border rounded-lg p-5 space-y-4">
            <div className="flex flex-wrap items-start justify-between gap-3 border-b border-soc-border pb-3">
              <div>
                <div className="flex items-center gap-2 text-xs font-mono text-soc-cyan">
                  <FileText className="w-4 h-4" />
                  <span>REPORT · {report.incident_id}</span>
                </div>
                <h2 className="text-base font-semibold text-gray-100 mt-1">
                  {report.title}
                </h2>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <button
                  onClick={handleCopyMarkdown}
                  className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded text-xs font-mono bg-soc-panel border border-soc-borderBright text-gray-200 hover:border-soc-cyan/50 hover:text-soc-cyan"
                >
                  {copiedReport ? (
                    <>
                      <Check className="w-3.5 h-3.5 text-emerald-400" />
                      Copied
                    </>
                  ) : (
                    <>
                      <Copy className="w-3.5 h-3.5" />
                      Copy MD
                    </>
                  )}
                </button>
                <button
                  onClick={() => window.print()}
                  className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded text-xs font-mono bg-soc-panel border border-soc-borderBright text-gray-200 hover:border-soc-cyan/50 hover:text-soc-cyan"
                >
                  <Printer className="w-3.5 h-3.5" />
                  Print
                </button>
                <button
                  onClick={() =>
                    triggerDownload(
                      `${report.incident_id}-report.json`,
                      JSON.stringify(report, null, 2),
                      "application/json"
                    )
                  }
                  className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded text-xs font-mono bg-soc-panel border border-soc-borderBright text-gray-200 hover:border-soc-cyan/50 hover:text-soc-cyan"
                >
                  <Download className="w-3.5 h-3.5" />
                  JSON
                </button>
                <button
                  onClick={() =>
                    triggerDownload(
                      `${report.incident_id}-report.md`,
                      reportToMarkdown(report),
                      "text/markdown"
                    )
                  }
                  className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded text-xs font-mono bg-soc-cyan/15 border border-soc-cyan/40 text-soc-cyan hover:bg-soc-cyan/25"
                >
                  <Download className="w-3.5 h-3.5" />
                  Markdown
                </button>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <SeverityBadge severity={report.risk_assessment.severity} />
              <StatusBadge status={report.human_decision.approval_status} />
              <span className="text-xs font-mono text-gray-400">
                Score: {report.risk_assessment.risk_score}/100 · Confidence:{" "}
                {report.risk_assessment.confidence}%
              </span>
            </div>

            <div className="bg-soc-bg border border-soc-border rounded p-3 text-xs text-gray-200">
              {report.summary}
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-3 text-xs">
              <div className="bg-soc-bg border border-soc-border rounded p-3 space-y-1">
                <div className="font-mono text-[11px] uppercase text-gray-400">
                  Human Decision Record
                </div>
                <div>
                  Analyst:{" "}
                  <span className="text-gray-200 font-mono">
                    {report.human_decision.analyst_name || "Awaiting Review"}
                  </span>
                </div>
                <div>
                  Rationale:{" "}
                  <span className="text-gray-300">
                    {report.human_decision.rationale || "Pending human decision"}
                  </span>
                </div>
              </div>

              <div className="bg-soc-bg border border-soc-border rounded p-3 space-y-1">
                <div className="font-mono text-[11px] uppercase text-gray-400">
                  Retrieved Playbook
                </div>
                <div className="text-gray-200 font-medium">
                  {report.retrieved_playbook?.id} · {report.retrieved_playbook?.name}
                </div>
                <div className="text-gray-400 font-mono text-[11px]">
                  {report.retrieved_playbook?.reference_source}
                </div>
              </div>
            </div>

            <div className="space-y-1.5 text-xs">
              <div className="font-mono text-[11px] uppercase text-gray-400">
                Event Timeline ({report.timeline.length} alert(s))
              </div>
              <div className="bg-soc-bg border border-soc-border rounded p-3 space-y-1.5 font-mono text-[11px]">
                {report.timeline.map((item) => (
                  <div key={item.alert_id} className="text-gray-300">
                    <span className="text-soc-cyan">{item.timestamp}</span> · {item.alert_id} ·{" "}
                    {item.rule_name} ({item.severity}) on {item.host}
                  </div>
                ))}
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
