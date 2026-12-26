import {
  Activity,
  Bell,
  Bot,
  CheckSquare,
  FileText,
  History,
  Layers,
  Shield,
  BookOpen,
} from "lucide-react";

const NAV_ITEMS = [
  { id: "overview", label: "Overview Dashboard", icon: Activity },
  { id: "alerts", label: "Alerts", icon: Bell },
  { id: "incidents", label: "Incidents", icon: Layers },
  { id: "triage", label: "AI Triage", icon: Bot },
  { id: "approvals", label: "Review Queue", icon: CheckSquare, showPending: true },
  { id: "reports", label: "Incident Reports", icon: FileText },
  { id: "audit", label: "Audit Logs", icon: History },
  { id: "playbooks", label: "Playbooks & About", icon: BookOpen },
];

export default function Sidebar({ activePage, onNavigate, pendingCount = 0 }) {
  return (
    <aside className="w-60 shrink-0 bg-soc-surface border-r border-soc-border flex flex-col">
      <div className="h-14 px-4 border-b border-soc-border flex items-center gap-2.5">
        <div className="w-8 h-8 rounded-md bg-soc-cyan/15 border border-soc-cyan/40 flex items-center justify-center text-soc-cyan">
          <Shield className="w-4 h-4" />
        </div>
        <div className="min-w-0">
          <div className="text-sm font-bold tracking-wide text-gray-100">
            SENTINEL
          </div>
          <div className="text-[10px] font-mono text-soc-cyan truncate">
            KERNELX · HLT-AG-30
          </div>
        </div>
      </div>

      <nav className="flex-1 p-3 space-y-1 overflow-y-auto">
        {NAV_ITEMS.map((item) => {
          const Icon = item.icon;
          const isActive = activePage === item.id;
          return (
            <button
              key={item.id}
              onClick={() => onNavigate(item.id)}
              className={`w-full flex items-center justify-between px-3 py-2 rounded-md text-xs font-medium transition-colors ${
                isActive
                  ? "bg-soc-cyan/10 text-soc-cyan border border-soc-cyan/30"
                  : "text-gray-300 hover:bg-soc-panel hover:text-gray-100 border border-transparent"
              }`}
            >
              <span className="flex items-center gap-2.5 truncate">
                <Icon className="w-4 h-4 shrink-0" />
                <span className="truncate">{item.label}</span>
              </span>
              {item.showPending && pendingCount > 0 && (
                <span className="px-1.5 py-0.5 text-[10px] font-mono rounded bg-amber-500/20 text-amber-300 border border-amber-500/30 tabular-nums">
                  {pendingCount}
                </span>
              )}
            </button>
          );
        })}
      </nav>

      <div className="p-3 border-t border-soc-border text-[11px] text-gray-400 space-y-1">
        <div className="flex items-center justify-between">
          <span className="font-mono">MODE</span>
          <span className="text-emerald-400 font-mono">READ-ONLY / SAFE</span>
        </div>
        <div className="text-[10px] text-gray-500">
          Human approval required before any response action.
        </div>
      </div>
    </aside>
  );
}
