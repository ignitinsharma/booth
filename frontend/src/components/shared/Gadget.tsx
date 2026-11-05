import Link from "next/link";
import { cn } from "@/lib/utils";

export const GADGET_GRID = "grid grid-cols-12 items-stretch gap-4";
export const GADGET_CARD = "col-span-12 flex h-full min-w-0 flex-col rounded-lg border border-border bg-surface";
export const GADGET_HEADER = "flex items-center gap-2 px-4 py-3";
export const GADGET_FOOTER = "border-t border-border px-4 py-2.5";

export function gadgetBodyClass(padding: "md" | "none") {
  return cn("flex-1", padding === "md" ? "px-4 pb-4" : "pb-2");
}

type Props = {
  title: string;
  /** Small text after the title, e.g. a count. */
  meta?: React.ReactNode;
  /** Icon buttons on the right of the header. */
  actions?: React.ReactNode;
  /** "See all" style link in the footer. */
  footer?: { href: string; label: string };
  /** Grid placement, e.g. "md:col-span-6 xl:col-span-4". */
  className?: string;
  /** Body padding: "md" (p-4) or "none" for full-width rows. */
  padding?: "md" | "none";
  headerClassName?: string;
  actionsClassName?: string;
  children: React.ReactNode;
};

/** Jira dashboard gadget (DESIGN.md §7): flat card, header with title and actions, body, optional footer link. */
export function Gadget({ title, meta, actions, footer, className, padding = "md", headerClassName, actionsClassName, children }: Props) {
  return (
    <section className={cn(GADGET_CARD, className)}>
      <header className={cn(GADGET_HEADER, headerClassName)}>
        <h2 className="text-base font-semibold text-text">{title}</h2>
        {meta && <span className="text-sm text-text-subtlest tabular-nums">{meta}</span>}
        {actions && <div className={cn("ml-auto flex items-center gap-1", actionsClassName)}>{actions}</div>}
      </header>
      <div className={gadgetBodyClass(padding)}>{children}</div>
      {footer && (
        <footer className={GADGET_FOOTER}>
          <Link href={footer.href} className="rounded-sm text-sm font-medium text-primary hover:underline focus-visible:outline-2 focus-visible:outline-focus">
            {footer.label}
          </Link>
        </footer>
      )}
    </section>
  );
}
