import Link from "next/link";
import { ClipboardList } from "lucide-react";
import { EmptyState } from "@/components/shared/EmptyState";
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
  task: { icon: CircleCheck, className: "bg-success-subtle text-success" },
  issue: { icon: CircleAlert, className: "bg-warning-subtle text-danger" },
  message: { icon: MessageSquare, className: "bg-neutral-subtle text-text-subtle" },
  update: { icon: PencilLine, className: "bg-neutral-subtle text-text-subtle" },
  assign: { icon: UserPlus, className: "bg-neutral-subtle text-text-subtle" },
  admin: { icon: Settings, className: "bg-neutral-subtle text-text-subtle" },
  info: { icon: Dot, className: "bg-neutral-subtle text-text-subtle" },
};

type Props = { items: ActivityItem[]; showBooth?: boolean; empty?: string };

/** Icon + "Booth 14 · action" + "actor · when" rows. */
export function ActivityList({ items, showBooth = true, empty = "No activity yet." }: Props) {
  if (items.length === 0) return <EmptyState size="compact" icon={ClipboardList} title={empty} />;
  return (
    <ol className="flex flex-col gap-4">
      {items.map((item) => {
        const { icon: Icon, className } = KIND[item.kind] ?? KIND.info;
        const booth = showBooth && item.booth_id;
        return (
          <li key={item.id} className="flex gap-3">
            <span className={cn("flex size-8 shrink-0 items-center justify-center rounded-md", className)}>
              <Icon size={16} strokeWidth={1.75} />
            </span>
            <div className="min-w-0 text-sm">
              <p className="text-text">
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
              <p className="text-xs text-text-subtle">
                {item.actor} · {item.when}
              </p>
            </div>
          </li>
        );
      })}
    </ol>
  );
}
