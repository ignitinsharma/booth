"use client";
import { Cell, Pie, PieChart } from "recharts";

type Segment = { label: string; value: number; color: string };
type Props = { segments: Segment[]; centerValue: number; centerLabel: string; size?: number };

/** Thin ring, flat segments with 2px white gaps, total in the middle (DESIGN.md §4.4 DonutChart). */
export function DonutChart({ segments, centerValue, centerLabel, size = 168 }: Props) {
  const summary = segments.map((s) => `${s.label} ${s.value}`).join(", ");
  const empty = segments.every((s) => s.value === 0);
  const data = empty ? [{ label: "none", value: 1, color: "var(--color-track)" }] : segments;

  return (
    <div className="relative mx-auto" style={{ width: size, height: size }} role="img" aria-label={`${centerValue} ${centerLabel}: ${summary}`}>
      <PieChart width={size} height={size}>
        <Pie
          data={data}
          dataKey="value"
          nameKey="label"
          innerRadius={size * 0.4}
          outerRadius={size / 2}
          paddingAngle={0}
          stroke="var(--color-surface)"
          strokeWidth={empty ? 0 : 2}
          startAngle={90}
          endAngle={-270}
          animationDuration={500}
        >
          {data.map((s) => <Cell key={s.label} fill={s.color} />)}
        </Pie>
      </PieChart>
      <div className="absolute inset-0 flex flex-col items-center justify-center" aria-hidden>
        <span className="text-2xl font-semibold tabular-nums text-text">{centerValue}</span>
        <span className="text-xs text-text-subtle">{centerLabel}</span>
      </div>
    </div>
  );
}
