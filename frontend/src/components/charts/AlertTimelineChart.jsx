export default function AlertTimelineChart({ data = [] }) {
  const maxVal = Math.max(1, ...data.map((d) => d.alerts));

  return (
    <div className="bg-soc-surface border border-soc-border rounded-lg p-4 flex flex-col">
      <div className="flex items-center justify-between mb-4">
        <div>
          <h2 className="text-xs font-mono uppercase tracking-wider text-gray-300">
            Alert Activity Timeline
          </h2>
          <p className="text-[11px] text-gray-500 mt-0.5">
            Ingested synthetic events grouped by UTC hour
          </p>
        </div>
        <span className="text-[11px] font-mono text-soc-cyan">LIVE DATA</span>
      </div>

      {data.length === 0 ? (
        <div className="flex-1 flex items-center justify-center py-8 text-xs text-gray-500 font-mono">
          No alert buckets recorded yet.
        </div>
      ) : (
        <div className="flex items-end gap-3 h-36 pt-4 px-2 border-b border-soc-border">
          {data.map((bucket) => {
            const heightPct = Math.max(10, Math.round((bucket.alerts / maxVal) * 100));
            const label = bucket.time.slice(11, 16);
            return (
              <div
                key={bucket.time}
                className="flex-1 flex flex-col items-center justify-end gap-1.5 h-full min-w-0"
              >
                <span className="text-[11px] font-mono text-soc-cyan tabular-nums">
                  {bucket.alerts}
                </span>
                <div
                  className="w-full max-w-[44px] bg-gradient-to-t from-soc-blue to-soc-cyan rounded-t transition-all duration-300"
                  style={{ height: `${heightPct}%` }}
                  title={`${bucket.time}: ${bucket.alerts} alert(s)`}
                />
                <span className="text-[10px] font-mono text-gray-400 truncate">
                  {label}
                </span>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
