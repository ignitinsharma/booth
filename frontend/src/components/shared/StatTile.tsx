import Link from "next/link";
import type { LucideIcon } from "lucide-react";
import { Card } from "@/components/ui/card";
import { cn } from "@/lib/utils";

type Props = {
  label: string;
  value: number | string;
  icon: LucideIcon;
  href?: string;
  /** A quiet line under the label, e.g. how to start a streak that's still zero. */
  hint?: string;
  /** "danger" tints the number (used when open issues need attention). */
  tone?: "default" | "danger";
  /** Use the lighter icon treatment on overview pages. */
  iconStyle?: "subtle" | "primary";
};

/** A single number with its label. Lifts on hover when it links somewhere. */
export function StatTile({ label, value, icon: Icon, href, hint, tone = "default", iconStyle = "subtle" }: Props) {
  const body = (
    <Card
      size="sm"
      className={cn(
        "flex-row items-center gap-4 px-5 transition-colors duration-200",
        href && " hover:bg-surface-hover"
      )}
    >
      <span className={cn(
        "flex shrink-0 items-center justify-center",
        iconStyle === "primary"
          ? "size-8 text-primary"
          : "size-11 rounded-md bg-neutral-subtle text-text-subtle"
      )}>
        <Icon size={20} strokeWidth={1.75} />
      </span>
      <div className="min-w-0">
        <div className={cn("text-2xl font-medium tabular-nums", tone === "danger" ? "text-danger" : "text-text")}>
          {value}
        </div>
        <div className="text-xs text-text-subtle">{label}</div>
        {hint && <div className="mt-0.5 text-xs text-text-subtlest">{hint}</div>}
      </div>
    </Card>
  );
  return href ? (
    <Link href={href} className="group rounded-lg focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus">
      {body}
    </Link>
  ) : (
    body
  );
}
