export default function LoadingSkeleton({ rows = 4 }) {
  return (
    <div className="space-y-3 animate-pulse">
      <div className="grid grid-cols-1 md:grid-cols-4 gap-3">
        {[1, 2, 3, 4].map((i) => (
          <div
            key={i}
            className="h-24 bg-soc-surface border border-soc-border rounded-lg"
          />
        ))}
      </div>
      <div className="bg-soc-surface border border-soc-border rounded-lg p-4 space-y-2.5">
        {Array.from({ length: rows }).map((_, idx) => (
          <div key={idx} className="h-9 bg-soc-panel rounded" />
        ))}
      </div>
    </div>
  );
}
