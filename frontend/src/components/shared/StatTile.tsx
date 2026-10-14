import Link from "next/link";
import type { LucideIcon } from "lucide-react";
import { Card } from "@/components/ui/card";
import { cn } from "@/lib/utils";

type Props = { label: string; value: number; icon: LucideIcon; href?: string };

/** A single number with its label. Lifts on hover when it links somewhere. */
export function StatTile({ label, value, icon: Icon, href }: Props) {
  const body = (
    <Card
      size="sm"
      className={cn(
        "flex-row items-center gap-4 px-5 transition-[translate,box-shadow] duration-200",
        href && "group-hover:-translate-y-0.5 group-hover:shadow-pop"
      )}
    >
      <span className="flex size-11 shrink-0 items-center justify-center rounded-pill bg-surface-soft text-ink-muted">
        <Icon size={20} strokeWidth={1.75} />
      </span>
      <div>
        <div className="text-2xl font-medium tabular-nums text-ink">{value}</div>
        <div className="text-xs text-ink-muted">{label}</div>
      </div>
    </Card>
  );
  return href ? (
    <Link href={href} className="group rounded-card focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-dark">
      {body}
    </Link>
  ) : (
    body
  );
}
