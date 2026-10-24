import Link from "next/link";
import { Skeleton } from "@/components/ui/skeleton";
import { cn } from "@/lib/utils";

type Props = {
  title: string;
  /** Small text after the title, e.g. a count. */
  meta?: React.ReactNode;
  /** Icon buttons on the right of the header. */
  actions?: React.ReactNode;
  /** "See all" style link in the footer. */
  footer?: { href: string; label: string };
  /** Keep the footer's shape without making its link focusable while loading. */
  loading?: boolean;
  /** Grid placement, e.g. "md:col-span-6 xl:col-span-4". */
  className?: string;
  /** Body padding: "md" (p-4) or "none" for full-width rows. */
  padding?: "md" | "none";
  children: React.ReactNode;
};

/** Jira dashboard gadget (DESIGN.md §7): flat card, header with title and actions, body, optional footer link. */
export function Gadget({ title, meta, actions, footer, loading = false, className, padding = "md", children }: Props) {
  return (
    <section className={cn("col-span-12 flex min-w-0 flex-col rounded-lg border border-border bg-surface", className)}>
      <header className="flex items-center gap-2 px-4 py-3">
        <h2 className="text-base font-semibold text-text">{title}</h2>
        {meta && <span className="text-sm text-text-subtlest tabular-nums">{meta}</span>}
        {actions && <div className="ml-auto flex items-center gap-1">{actions}</div>}
      </header>
      <div className={cn("flex-1", padding === "md" ? "px-4 pb-4" : "pb-2")}>{children}</div>
      {footer && (
        <footer className="border-t border-border px-4 py-2.5">
          {loading ? <Skeleton aria-hidden="true" className="h-4 w-28" /> : (
            <Link href={footer.href} className="rounded-sm text-sm font-medium text-primary hover:underline focus-visible:outline-2 focus-visible:outline-focus">
              {footer.label}
            </Link>
          )}
        </footer>
      )}
    </section>
  );
}
