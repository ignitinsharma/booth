import { Sparkles, type LucideIcon } from "lucide-react";
import { cn } from "@/lib/utils";

type Props = {
  /** Sticker illustration; omit for the plain dashed placeholder. */
  icon?: LucideIcon;
  title?: React.ReactNode;
  children?: React.ReactNode;
  className?: string;
};

/** Compact placeholder for one empty group inside a page. Page-level empties use `EmptyState`. */
export function EmptyCard({ icon: Icon, title, children, className }: Props) {
  return (
    <div
      className={cn(
        "flex flex-col items-center gap-2 rounded-lg border border-dashed border-border px-4 py-6 text-center",
        className
      )}
    >
      {Icon && (
        <span className="relative mb-1 flex size-14 items-center justify-center" aria-hidden>
          <span className="absolute inset-0 rounded-full bg-primary-subtle" />
          <span className="absolute -right-0.5 -bottom-0.5 flex size-5 items-center justify-center rounded-full border border-border bg-surface text-primary-subtle-text">
            <Sparkles size={10} strokeWidth={1.75} />
          </span>
          <Icon size={24} strokeWidth={1.75} className="relative -rotate-6 text-primary-subtle-text" />
        </span>
      )}
      {title && <p className="text-sm font-medium text-text">{title}</p>}
      {children && <div className="text-xs text-text-subtle">{children}</div>}
    </div>
  );
}
