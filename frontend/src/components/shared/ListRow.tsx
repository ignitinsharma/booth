import Link from "next/link";
import { ChevronRight } from "lucide-react";
import { Lozenge, type LozengeTone } from "@/components/ui/lozenge";

type Props = {
  href?: string;
  onClick?: React.MouseEventHandler<HTMLButtonElement>;
  onPointerEnter?: React.PointerEventHandler<HTMLButtonElement>;
  onFocus?: React.FocusEventHandler<HTMLButtonElement>;
  title: React.ReactNode;
  subtitle?: React.ReactNode;
  /** Small coloured status dot, e.g. "var(--color-data-red)". */
  dot?: string;
  /** Screen-reader text for the dot. */
  dotLabel?: string;
  /** Quiet value on the right (a score, a count). */
  trailing?: React.ReactNode;
  /** Show `trailing` as a status lozenge in this tone. */
  tone?: LozengeTone;
};

/** A clickable list row: soft grey on hover, arrow fades in. Put rows in a <ul> inside a card with px-2. */
export function ListRow({ href, onClick, onPointerEnter, onFocus, title, subtitle, dot, dotLabel, trailing, tone }: Props) {
  const content = <>
    {dot && <span className="size-2 shrink-0 rounded-full" style={{ background: dot }} aria-label={dotLabel} />}
    <span className="min-w-0 flex-1">
      <span className="block truncate text-sm font-semibold text-text">{title}</span>
      {subtitle && <span className="block truncate text-xs text-text-subtle">{subtitle}</span>}
    </span>
    {trailing !== undefined &&
      (tone ? <Lozenge tone={tone}>{trailing}</Lozenge> : <span className="shrink-0 text-sm tabular-nums text-text-subtle">{trailing}</span>)}
    <ChevronRight size={16} strokeWidth={1.75} className="-ml-1 shrink-0 text-text-subtlest opacity-0 transition-opacity group-hover:opacity-100" />
  </>;
  const classes = "group flex w-full items-center gap-3 rounded-md px-3 py-3 text-left transition-colors hover:bg-surface-hover focus-visible:outline-2 focus-visible:outline-focus";
  return (
    <li>
      {onClick
        ? <button type="button" className={classes} onClick={onClick} onPointerEnter={onPointerEnter} onFocus={onFocus}>{content}</button>
        : <Link href={href!} className={classes}>{content}</Link>}
    </li>
  );
}
