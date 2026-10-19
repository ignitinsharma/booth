import { cn } from "@/lib/utils";
import type { FieldHomeWeek } from "../types";

/** Seven day cells, oldest first: my completed tasks per day. The API's last cell is always today. */
export function WeekStrip({ items }: { items: FieldHomeWeek[] }) {
  return (
    <div className="overflow-x-auto rounded-lg border border-border bg-surface">
      <ol className="grid min-w-[19rem] grid-cols-7 divide-x divide-border">
        {items.map((d, i) => {
          const today = i === items.length - 1;
          return (
            <li
              key={d.date}
              aria-current={today ? "date" : undefined}
              className={cn("flex flex-col items-center gap-0.5 px-1 py-2.5", today && "bg-primary-subtle")}
            >
              <span className={cn("text-xs text-text-subtle", today && "font-medium text-primary-subtle-text")}>{d.label}</span>
              <span className="text-sm font-semibold tabular-nums text-text">{d.count}</span>
              <span className="text-[11px] tabular-nums text-text-subtlest">{Number(d.date.slice(8, 10))}</span>
            </li>
          );
        })}
      </ol>
    </div>
  );
}
