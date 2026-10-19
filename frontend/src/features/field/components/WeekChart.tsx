"use client";
import { Bar, BarChart, Cell, LabelList, ResponsiveContainer, Tooltip, XAxis } from "recharts";
import type { FieldHomeWeek } from "../types";

type Day = FieldHomeWeek & { shown: string };
type TipProps = { active?: boolean; payload?: { payload?: Day }[] };

/** The hovered day: its date and count, then up to three of its tasks. */
function WeekTip({ active, payload }: TipProps) {
  const day = payload?.[0]?.payload;
  if (!active || !day) return null;
  const label = new Date(`${day.date}T00:00:00Z`).toLocaleDateString(undefined, {
    weekday: "short", day: "numeric", timeZone: "UTC",
  });
  const more = day.count - day.tasks.slice(0, 3).length;
  return (
    <div className="rounded-md border border-border bg-surface px-3 py-2 text-xs shadow-overlay">
      <p className="font-medium text-text">
        {label} · {day.count} {day.count === 1 ? "task" : "tasks"} completed
      </p>
      {day.tasks.length > 0 && (
        <ul className="mt-1 flex flex-col gap-0.5 text-text-subtle">
          {day.tasks.slice(0, 3).map((t) => (
            <li key={t.id}>{t.title} · Booth {t.booth}</li>
          ))}
          {more > 0 && <li className="text-text-subtlest">+{more} more</li>}
        </ul>
      )}
    </div>
  );
}

type Props = { days: FieldHomeWeek[] };

/** My finished tasks per day, this week. Hover, tap or focus a bar to see that day's tasks. */
export function WeekChart({ days }: Props) {
  const data: Day[] = days.map((d) => ({ ...d, shown: d.count > 0 ? String(d.count) : "" }));
  const last = days.length - 1;
  const summary = `Tasks completed this week: ${days.map((d) => `${d.label} ${d.count}`).join(", ")}.`;

  return (
    <div className="h-32">
      <p className="sr-only">{summary}</p>
      <ResponsiveContainer width="100%" height="100%">
        <BarChart data={data} accessibilityLayer margin={{ top: 16, right: 0, bottom: 0, left: 0 }}>
          <XAxis dataKey="label" tickLine={false} axisLine={false} interval={0}
                 tick={{ fontSize: 12, fill: "var(--color-text-subtlest)" }} />
          <Tooltip content={<WeekTip />} cursor={false} />
          <Bar dataKey="count" maxBarSize={28} minPointSize={2} radius={[4, 4, 0, 0]} isAnimationActive={false}>
            {data.map((d, i) => (
              <Cell
                key={d.date}
                fill={d.count === 0 ? "var(--color-track)" : "var(--color-data-blue)"}
                fillOpacity={d.count === 0 || i === last ? 1 : 0.35}
              />
            ))}
            <LabelList dataKey="shown" position="top" fontSize={11} fill="var(--color-text-subtlest)" />
          </Bar>
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
}
