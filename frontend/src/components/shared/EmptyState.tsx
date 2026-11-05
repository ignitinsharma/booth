import { Sparkles, type LucideIcon } from "lucide-react";
import { Card } from "@/components/ui/card";
import { cn } from "@/lib/utils";

type Props = {
  icon: LucideIcon;
  title: string;
  description?: React.ReactNode;
  /** Kept for screens that have not moved to the description prop yet. */
  message?: React.ReactNode;
  action?: React.ReactNode;
  className?: string;
  size?: "default" | "compact" | "micro";
  variant?: "card" | "inline";
};

/**
 * Shared empty, unavailable, and no-results presentation. Pass an icon, title, optional description/action;
 * use compact for empty results inside an existing card, form, list, or popover.
 */
export function EmptyState({ icon: Icon, title, description, message, action, className, size = "default", variant = "card" }: Props) {
  const compact = size === "compact";
  const micro = size === "micro";
  const content = (
    <>
      <span className={cn("relative flex items-center justify-center", micro ? "size-4" : compact ? "size-12" : "size-16")} aria-hidden>
        {!micro && <span className="absolute inset-0 rounded-full bg-primary-subtle" />}
        {!micro && <span className="absolute -right-0.5 -bottom-0.5 flex size-5 items-center justify-center rounded-full border border-border bg-surface text-primary-subtle-text">
          <Sparkles size={10} strokeWidth={1.75} />
        </span>}
        <Icon size={micro ? 16 : compact ? 20 : 24} strokeWidth={1.75} className={cn("relative", micro ? "text-text-subtlest" : "-rotate-6 text-primary-subtle-text")} />
      </span>
      <div className="space-y-1">
        <h2 className={cn("leading-normal", micro ? "text-xs font-normal text-text-subtle" : compact ? "text-sm font-semibold text-text" : "text-base font-semibold text-text")}>{title}</h2>
        {(description ?? message) && <p className="text-sm leading-relaxed text-text-subtle">{description ?? message}</p>}
      </div>
      {action}
    </>
  );

  const layout = cn(
    "flex w-full items-center justify-center text-center",
    micro ? "flex-row gap-2 p-4" : compact ? "flex-col gap-3 p-4" : "min-h-64 flex-col gap-4 p-6",
    className,
  );

  return variant === "inline" ? (
    <div className={layout}>{content}</div>
  ) : (
    <Card className={cn(layout, "rounded-xl border-border bg-surface")}>{content}</Card>
  );
}
