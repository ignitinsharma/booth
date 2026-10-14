import Link from "next/link";
import { ChevronRight } from "lucide-react";

export type LegendItem = { label: string; value: number; color: string; href?: string };

/** Dot + label + value rows, e.g. under a donut chart. `color` is a CSS colour such as "var(--color-data-green)". */
export function StatLegend({ items }: { items: LegendItem[] }) {
  return (
    <ul className="flex flex-col gap-1">
      {items.map((item) => {
        const row = (
          <>
            <span className="size-2 shrink-0 rounded-pill" style={{ background: item.color }} aria-hidden />
            <span className="text-sm text-ink-muted">{item.label}</span>
            <span className="ml-auto text-sm font-medium tabular-nums text-ink">{item.value}</span>
          </>
        );
        return (
          <li key={item.label}>
            {item.href ? (
              <Link
                href={item.href}
                className="group flex items-center gap-3 rounded-item px-2 py-1.5 transition-colors hover:bg-surface-soft focus-visible:outline-2 focus-visible:outline-dark"
              >
                {row}
                <ChevronRight size={16} strokeWidth={1.75} className="text-ink-subtle opacity-0 transition-opacity group-hover:opacity-100" />
              </Link>
            ) : (
              <div className="flex items-center gap-3 px-2 py-1.5">{row}</div>
            )}
          </li>
        );
      })}
    </ul>
  );
}
