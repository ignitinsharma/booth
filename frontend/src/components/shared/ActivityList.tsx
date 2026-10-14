import Link from "next/link";
import {
  CircleAlert, CircleCheck, Dot, MessageSquare, PencilLine, Settings, UserPlus, type LucideIcon,
} from "lucide-react";
import { cn } from "@/lib/utils";

/** One audit-log entry (FeedOut in app/routers/api.py). */
export type ActivityItem = {
  id: number;
  kind: "task" | "issue" | "message" | "update" | "assign" | "admin" | "info";
  action: string;
  actor: string;
  booth_id: number | null;
  booth_number: number | null;
  when: string;
};

// colour only where it carries meaning: completed work and problems
const KIND: Record<ActivityItem["kind"], { icon: LucideIcon; className: string }> = {
  task: { icon: CircleCheck, className: "bg-tint-mint text-data-green" },
  issue: { icon: CircleAlert, className: "bg-tint-peach text-data-red" },
  message: { icon: MessageSquare, className: "bg-surface-soft text-ink-muted" },
  update: { icon: PencilLine, className: "bg-surface-soft text-ink-muted" },
  assign: { icon: UserPlus, className: "bg-surface-soft text-ink-muted" },
  admin: { icon: Settings, className: "bg-surface-soft text-ink-muted" },
  info: { icon: Dot, className: "bg-surface-soft text-ink-muted" },
};

type Props = { items: ActivityItem[]; showBooth?: boolean; empty?: string };

/** Icon + "Booth 14 · action" + "actor · when" rows. */
export function ActivityList({ items, showBooth = true, empty = "No activity yet." }: Props) {
  if (items.length === 0) return <p className="py-6 text-sm text-ink-muted">{empty}</p>;
  return (
    <ol className="flex flex-col gap-4">
      {items.map((item) => {
        const { icon: Icon, className } = KIND[item.kind] ?? KIND.info;
        const booth = showBooth && item.booth_id;
        return (
          <li key={item.id} className="flex gap-3">
            <span className={cn("flex size-8 shrink-0 items-center justify-center rounded-pill", className)}>
              <Icon size={16} strokeWidth={1.75} />
            </span>
            <div className="min-w-0 text-sm">
              <p className="text-ink">
                {booth && (
                  <>
                    <Link href={`/booths/${item.booth_id}`} className="font-semibold hover:underline">
                      Booth {item.booth_number}
                    </Link>
                    {" · "}
                  </>
                )}
                {item.action}
              </p>
              <p className="text-xs text-ink-muted">
                {item.actor} · {item.when}
              </p>
            </div>
          </li>
        );
      })}
    </ol>
  );
}
