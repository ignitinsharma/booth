import Link from "next/link";
import { ChevronRight } from "lucide-react";

type Props = {
  href: string;
  title: React.ReactNode;
  subtitle?: React.ReactNode;
  /** Small coloured status dot, e.g. "var(--color-data-red)". */
  dot?: string;
  /** Screen-reader text for the dot. */
  dotLabel?: string;
  /** Quiet value on the right (a score, a count). */
  trailing?: React.ReactNode;
};

/** A clickable list row: soft grey on hover, arrow fades in. Put rows in a <ul> inside a card with px-2. */
export function ListRow({ href, title, subtitle, dot, dotLabel, trailing }: Props) {
  return (
    <li>
      <Link
        href={href}
        className="group flex items-center gap-3 rounded-item px-3 py-3 transition-colors hover:bg-surface-soft focus-visible:outline-2 focus-visible:outline-dark"
      >
        {dot && <span className="size-2 shrink-0 rounded-pill" style={{ background: dot }} aria-label={dotLabel} />}
        <span className="min-w-0 flex-1">
          <span className="block truncate text-sm font-semibold text-ink">{title}</span>
          {subtitle && <span className="block truncate text-xs text-ink-muted">{subtitle}</span>}
        </span>
        {trailing !== undefined && <span className="shrink-0 text-sm tabular-nums text-ink-muted">{trailing}</span>}
        <ChevronRight
          size={16}
          strokeWidth={1.75}
          className="-ml-1 shrink-0 text-ink-subtle opacity-0 transition-opacity group-hover:opacity-100"
        />
      </Link>
    </li>
  );
}
