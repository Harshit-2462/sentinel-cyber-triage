const BAR_COLORS = {
  CRITICAL: "bg-red-500",
  HIGH: "bg-orange-500",
  MEDIUM: "bg-amber-500",
  LOW: "bg-emerald-500",
};

export default function SeverityBarChart({ data = [] }) {
  const total = data.reduce((sum, item) => sum + item.value, 0);

  return (
    <div className="bg-soc-surface border border-soc-border rounded-lg p-4">
      <div className="flex items-center justify-between mb-4">
        <div>
          <h2 className="text-xs font-mono uppercase tracking-wider text-gray-300">
            Incident Severity Distribution
          </h2>
          <p className="text-[11px] text-gray-500 mt-0.5">
            Live breakdown from SQLite incident records
          </p>
        </div>
        <span className="text-xs font-mono text-gray-400 tabular-nums">
          Total: {total}
        </span>
      </div>

      <div className="space-y-3">
        {data.map((item) => {
          const pct = total > 0 ? Math.round((item.value / total) * 100) : 0;
          return (
            <div key={item.name} className="space-y-1">
              <div className="flex items-center justify-between text-xs font-mono">
                <span className="text-gray-300">{item.name}</span>
                <span className="text-gray-400 tabular-nums">
                  {item.value} ({pct}%)
                </span>
              </div>
              <div className="h-2 bg-soc-bg rounded-full overflow-hidden border border-soc-border">
                <div
                  className={`h-full transition-all duration-300 ${
                    BAR_COLORS[item.name] || "bg-soc-cyan"
                  }`}
                  style={{ width: `${pct}%` }}
                />
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
