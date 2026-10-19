const TRACK = 56;

/** A flat 7-bar strip: my completed tasks per day. Plain CSS — no chart library needed for seven bars. */
export function WeekBars({ items, max }: { items: { label: string; count: number }[]; max: number }) {
  return (
    <div className="flex items-end gap-1.5">
      {items.map((d, i) => (
        <div key={i} className="flex flex-1 flex-col items-center gap-1">
          <span className="text-xs tabular-nums text-text-subtle">{d.count || ""}</span>
          <div className="flex w-full items-end" style={{ height: TRACK }}>
            <div
              className="w-full rounded-t-sm bg-primary"
              style={{ height: Math.max(d.count ? 6 : 2, Math.round((d.count / max) * TRACK)) }}
            />
          </div>
          <span className="text-xs text-text-subtlest">{d.label}</span>
        </div>
      ))}
    </div>
  );
}
