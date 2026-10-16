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
        "flex-row items-center gap-4 px-5 transition-colors duration-200",
        href && " hover:bg-surface-hover"
      )}
    >
      <span className="flex size-11 shrink-0 items-center justify-center rounded-md bg-neutral-subtle text-text-subtle">
        <Icon size={20} strokeWidth={1.75} />
      </span>
      <div>
        <div className="text-2xl font-medium tabular-nums text-text">{value}</div>
        <div className="text-xs text-text-subtle">{label}</div>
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
