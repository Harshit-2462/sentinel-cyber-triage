import { Database, RefreshCw, RotateCcw, ShieldCheck } from "lucide-react";

export default function TopBar({
  pageTitle,
  aiMode = "deterministic",
  isConnected = true,
  isLoadingBatch = false,
  onLoadSynthetic,
  onResetDemo,
  onRefresh,
}) {
  return (
    <header className="h-14 shrink-0 bg-soc-surface border-b border-soc-border px-5 flex items-center justify-between gap-4">
      <div className="flex items-center gap-3 min-w-0">
        <h1 className="text-sm font-semibold text-gray-100 truncate">
          {pageTitle}
        </h1>
        <span className="hidden md:inline-flex items-center gap-1.5 px-2 py-0.5 rounded border border-soc-borderBright bg-soc-panel text-[11px] font-mono text-gray-300">
          <span
            className={`w-2 h-2 rounded-full ${
              isConnected ? "bg-emerald-400 animate-pulse" : "bg-red-400"
            }`}
          />
          {isConnected ? "API LIVE" : "OFFLINE"}
        </span>
        <span className="hidden sm:inline-flex items-center gap-1.5 px-2 py-0.5 rounded border border-soc-borderBright bg-soc-panel text-[11px] font-mono text-gray-300">
          <ShieldCheck className="w-3.5 h-3.5 text-soc-cyan" />
          AI: {aiMode.toUpperCase()}
        </span>
      </div>

      <div className="flex items-center gap-2">
        <button
          onClick={onLoadSynthetic}
          disabled={isLoadingBatch}
          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md text-xs font-medium bg-soc-cyan/15 border border-soc-cyan/40 text-soc-cyan hover:bg-soc-cyan/25 disabled:opacity-50 transition-colors"
        >
          <Database className="w-3.5 h-3.5" />
          {isLoadingBatch ? "Loading Batch..." : "Load Synthetic Alerts"}
        </button>

        {onResetDemo && (
          <button
            onClick={onResetDemo}
            disabled={isLoadingBatch}
            title="Reset synthetic demo data"
            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-md border border-soc-borderBright bg-soc-panel text-xs text-gray-300 hover:text-amber-300 hover:border-amber-500/40 disabled:opacity-50 transition-colors"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            <span className="hidden md:inline">Reset</span>
          </button>
        )}

        <button
          onClick={onRefresh}
          title="Refresh data"
          className="p-1.5 rounded-md border border-soc-borderBright bg-soc-panel text-gray-300 hover:text-soc-cyan hover:border-soc-cyan/40 transition-colors"
        >
          <RefreshCw className="w-4 h-4" />
        </button>
      </div>
    </header>
  );
}
