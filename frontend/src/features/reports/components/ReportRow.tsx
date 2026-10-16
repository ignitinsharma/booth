import Link from "next/link";
import { ChevronRight } from "lucide-react";
import { cn } from "@/lib/utils";

export type Stat = { label: string; value: React.ReactNode; className?: string };

type Props = { href: string; columns: string; title: React.ReactNode; stats: Stat[] };

/** One table row (md and up) that stacks into a title plus labelled numbers on phones. Same layout as TaskRow. */
export function ReportRow({ href, columns, title, stats }: Props) {
  return (
    <li>
      <Link
        href={href}
        className={cn(
          "group flex flex-col gap-2 rounded-md px-3 py-3 transition-colors hover:bg-surface-hover focus-visible:outline-2 focus-visible:outline-focus",
          columns
        )}
      >
        <span className="flex min-w-0 items-center gap-3">{title}</span>
        <span className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-text-subtle md:contents">
          {stats.map((s) => (
            <span key={s.label} className={cn("tabular-nums md:text-sm", s.className)}>
              <span className="md:hidden">{s.label} </span>
              {s.value}
            </span>
          ))}
        </span>
        <ChevronRight
          size={16}
          strokeWidth={1.75}
          className="hidden text-text-subtlest opacity-0 transition-opacity group-hover:opacity-100 md:block"
        />
      </Link>
    </li>
  );
}

/** The column header row that goes with ReportRow (hidden on phones). */
export function ReportHeader({ columns, labels }: { columns: string; labels: string[] }) {
  return (
    <div className={cn("hidden px-3 pb-2 text-xs font-medium text-text-subtlest", columns)} aria-hidden>
      {labels.map((l) => <span key={l}>{l}</span>)}
      <span />
    </div>
  );
}
