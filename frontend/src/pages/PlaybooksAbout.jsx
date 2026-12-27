import { useEffect, useState } from "react";
import { BookOpen, Lock, Search, ShieldCheck } from "lucide-react";
import { sentinelApi } from "../api/sentinelApi";
import SeverityBadge from "../components/common/SeverityBadge";
import EmptyState from "../components/common/EmptyState";
import LoadingSkeleton from "../components/common/LoadingSkeleton";
import PromptGuardSandbox from "../components/triage/PromptGuardSandbox";

export default function PlaybooksAbout({ aiMode = "deterministic" }) {
  const [playbooks, setPlaybooks] = useState([]);
  const [search, setSearch] = useState("");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const filteredPlaybooks = playbooks.filter((pb) => {
    if (!search.trim()) return true;
    const q = search.toLowerCase();
    return (
      pb.id.toLowerCase().includes(q) ||
      pb.name.toLowerCase().includes(q) ||
      pb.category.toLowerCase().includes(q) ||
      pb.reference_source.toLowerCase().includes(q)
    );
  });

  useEffect(() => {
    sentinelApi
      .getPlaybooks()
      .then((data) => setPlaybooks(data.playbooks || []))
      .catch((err) => setError(err.message || "Failed to load playbooks."))
      .finally(() => setLoading(false));
  }, []);

  if (loading) return <LoadingSkeleton rows={4} />;
  if (error) {
    return <EmptyState isError title="Failed to load playbooks" description={error} />;
  }

  return (
    <div className="space-y-5">
      <div className="bg-soc-surface border border-soc-border rounded-lg p-5 grid grid-cols-1 md:grid-cols-2 gap-4">
        <div className="space-y-2">
          <div className="flex items-center gap-2 text-xs font-mono text-soc-cyan">
            <ShieldCheck className="w-4 h-4" />
            <span>SENTINEL · HLT-AG-30 · TEAM KERNELX</span>
          </div>
          <h2 className="text-base font-semibold text-gray-100">
            Smarter Incident Triage. Human-Controlled Response.
          </h2>
          <p className="text-xs text-gray-300 leading-relaxed">
            Sentinel is a read-only, human-approved SOC incident triage platform. It normalizes synthetic security alerts, groups related events transparently, classifies risk with explainable factors, retrieves curated playbooks, and requires explicit human approval before any simulated response.
          </p>
        </div>

        <div className="bg-soc-bg border border-soc-border rounded-md p-3.5 space-y-2 text-xs">
          <div className="flex items-center gap-2 font-mono text-[11px] uppercase text-emerald-400">
            <Lock className="w-3.5 h-3.5" />
            <span>Enforced Security Boundaries</span>
          </div>
          <ul className="space-y-1 text-gray-300 list-disc list-inside">
            <li>Active AI Engine Mode: <span className="font-mono text-soc-cyan">{aiMode.toUpperCase()}</span></li>
            <li>No live scanning, port probing, or automated firewall blocking.</li>
            <li>Untrusted alert text cannot invoke tools or downgrade severity.</li>
            <li>All triage decisions are logged in an immutable SQLite audit trail.</li>
          </ul>
        </div>
      </div>

      <PromptGuardSandbox />

      <div className="space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2 text-xs font-mono uppercase tracking-wider text-gray-300">
            <BookOpen className="w-4 h-4 text-soc-cyan" />
            <span>Curated & Versioned Playbooks ({filteredPlaybooks.length})</span>
          </div>
          <div className="relative min-w-[220px]">
            <Search className="w-3.5 h-3.5 text-gray-400 absolute left-2.5 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Filter by ID, category, NIST/MITRE..."
              className="w-full bg-soc-surface border border-soc-border rounded-md pl-8 pr-3 py-1.5 text-xs text-gray-100 placeholder-gray-500 focus:outline-none focus:border-soc-cyan"
            />
          </div>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          {filteredPlaybooks.map((pb) => (
            <div
              key={pb.id}
              className="bg-soc-surface border border-soc-border rounded-lg p-4 space-y-3"
            >
              <div className="flex items-start justify-between gap-2 border-b border-soc-border pb-2.5">
                <div>
                  <div className="text-[11px] font-mono text-soc-cyan">
                    {pb.id} · v{pb.version} · {pb.category}
                  </div>
                  <h3 className="text-sm font-semibold text-gray-100 mt-0.5">
                    {pb.name}
                  </h3>
                </div>
                <SeverityBadge severity={pb.risk_level} />
              </div>

              <p className="text-xs text-gray-300">{pb.description}</p>

              <div className="text-xs space-y-1">
                <div className="font-mono text-[10px] uppercase text-gray-500">
                  Recommended Safe Steps
                </div>
                <ol className="list-decimal list-inside space-y-1 text-gray-200 bg-soc-bg border border-soc-border rounded p-2.5">
                  {pb.recommended_safe_steps.map((step, idx) => (
                    <li key={idx}>{step}</li>
                  ))}
                </ol>
              </div>

              <div className="text-[11px] text-gray-400 font-mono space-y-0.5">
                <div>Reference: {pb.reference_source}</div>
                <div>Limitations: {pb.limitations}</div>
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
