"use client";
import { Bar, BarChart, Cell, LabelList, ResponsiveContainer, XAxis } from "recharts";
import type { FieldHomeWeek } from "../types";

type Props = { days: FieldHomeWeek[]; selected: number; onSelect: (index: number) => void };

/** My finished tasks per day, this week. Click a bar (or arrow through it) to read that day below. */
export function WeekChart({ days, selected, onSelect }: Props) {
  return (
    <div className="h-40">
      <ResponsiveContainer width="100%" height="100%">
        <BarChart data={days} accessibilityLayer margin={{ top: 16, right: 4, bottom: 0, left: 4 }}>
          <XAxis dataKey="label" tickLine={false} axisLine={false} interval={0}
                 tick={{ fontSize: 12, fill: "var(--color-text-subtle)" }} />
          <Bar dataKey="count" maxBarSize={40} minPointSize={2} radius={[4, 4, 0, 0]}
               isAnimationActive={false} onClick={(_: unknown, index: number) => onSelect(index)} className="cursor-pointer">
            {days.map((d, i) => (
              <Cell key={d.date} fill={i === selected ? "var(--color-primary)" : "var(--color-primary-subtle)"} />
            ))}
            <LabelList dataKey="count" position="top" fontSize={11} fill="var(--color-text-subtle)" />
          </Bar>
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
}
