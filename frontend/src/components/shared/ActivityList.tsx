import Link from "next/link";
import {
  CircleAlert, CircleCheck, Dot, MessageSquare, PencilLine, Settings, UserPlus, type LucideIcon,
} from "lucide-react";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { cn } from "@/lib/utils";

/** One audit-log entry (FeedOut in app/routers/api.py). */
export type ActivityItem = {
  id: number;
  kind: "task" | "issue" | "message" | "update" | "assign" | "admin" | "info";
  action: string;
  actor: string;
  actor_id?: number | null;
  actor_role?: string | null;
  booth_id: number | null;
  booth_number: number | null;
  booth_village?: string | null;
  when: string;
  time?: string;
  daily_update?: {
    id: number;
    households_visited: number;
    summary: string;
    tasks_completed_24h: number | null;
    has_problem: boolean | null;
  } | null;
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

type Props = {
  items: ActivityItem[];
  showBooth?: boolean;
  empty?: string;
  staff?: boolean;
  personActivityHref?: (personId: number) => string;
};

/** Icon + "Booth 14 · action" + "actor · when" rows. */
export function ActivityList({ items, showBooth = true, empty = "No activity yet.", staff = false,
                               personActivityHref }: Props) {
  if (items.length === 0) return <div className="rounded-lg border border-dashed border-border px-4 py-6 text-center text-sm text-text-subtle">{empty}</div>;
  return (
    <ol className="flex flex-col gap-4">
      {items.map((item) => {
        const { icon: Icon, className } = KIND[item.kind] ?? KIND.info;
        const booth = showBooth && item.booth_id;
        const personHref = item.actor_id && item.actor_role === "field" ? `/people/${item.actor_id}` :
          item.actor_id && personActivityHref ? personActivityHref(item.actor_id) : null;
        return (
          <li key={item.id} className="flex gap-3">
            {staff ? (
              <Avatar size="sm"><AvatarFallback className="bg-neutral-subtle text-xs font-medium text-text">
                {item.actor.split(" ").slice(0, 2).map((part) => part[0]).join("").toUpperCase()}
              </AvatarFallback></Avatar>
            ) : (
              <span className={cn("flex size-8 shrink-0 items-center justify-center rounded-md", className)}>
                <Icon size={16} strokeWidth={1.75} />
              </span>
            )}
            <div className="min-w-0 text-sm">
              {staff ? (
                <>
                  <p className="font-medium text-text">
                    {personHref
                      ? <Link href={personHref} className="hover:underline">{item.actor}</Link>
                      : item.actor}
                    <span className="ml-2 font-normal text-text-subtle">{item.time ?? item.when}</span>
                  </p>
                  <p className="text-text-subtle">
                    {booth && <><Link href={`/booths/${item.booth_id}`} className="text-primary hover:underline">Booth {item.booth_number}</Link>{item.booth_village && ` · ${item.booth_village}`} · </>}
                    {item.action}
                  </p>
                </>
              ) : (
                <>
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
                </>
              )}
              {item.daily_update && (
                <div className="mt-2 text-xs text-text">
                  <p className="font-medium tabular-nums">{item.daily_update.households_visited} households visited</p>
                  {item.daily_update.summary && <p className="line-clamp-2 whitespace-pre-wrap">{item.daily_update.summary}</p>}
                  <details className="mt-1">
                    <summary className="cursor-pointer text-primary focus-visible:outline-2 focus-visible:outline-focus">Full update</summary>
                    <div className="mt-2 flex flex-col gap-1 rounded-lg bg-neutral-subtle p-3">
                      <p>{item.actor} · {item.when}</p>
                      {item.booth_village && <p>Booth {item.booth_number} · {item.booth_village}</p>}
                      <p>{item.daily_update.households_visited} households visited</p>
                      {item.daily_update.tasks_completed_24h !== null &&
                        <p>{item.daily_update.tasks_completed_24h} tasks completed in the last 24h</p>}
                      {item.daily_update.has_problem !== null &&
                        <p>Problem flagged: {item.daily_update.has_problem ? "Yes" : "No"}</p>}
                      {item.daily_update.summary && <p className="whitespace-pre-wrap">{item.daily_update.summary}</p>}
                      {personHref &&
                        <Link href={personHref} className="text-primary underline">
                          {item.actor_role === "field" ? "View person" : "View their activity"}
                        </Link>}
                    </div>
                  </details>
                </div>
              )}
            </div>
          </li>
        );
      })}
    </ol>
  );
}
