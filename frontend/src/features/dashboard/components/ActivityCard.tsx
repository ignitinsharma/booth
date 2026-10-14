import Link from "next/link";
import {
  CircleAlert, CircleCheck, Dot, MessageSquare, PencilLine, Settings, UserPlus, type LucideIcon,
} from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { cn } from "@/lib/utils";
import type { FeedItem, FeedKind } from "../types";

// colour only where it carries meaning: completed work and problems
const KIND: Record<FeedKind, { icon: LucideIcon; className: string }> = {
  task: { icon: CircleCheck, className: "bg-tint-mint text-data-green" },
  issue: { icon: CircleAlert, className: "bg-tint-peach text-data-red" },
  message: { icon: MessageSquare, className: "bg-surface-soft text-ink-muted" },
  update: { icon: PencilLine, className: "bg-surface-soft text-ink-muted" },
  assign: { icon: UserPlus, className: "bg-surface-soft text-ink-muted" },
  admin: { icon: Settings, className: "bg-surface-soft text-ink-muted" },
  info: { icon: Dot, className: "bg-surface-soft text-ink-muted" },
};

export function ActivityCard({ items }: { items: FeedItem[] }) {
  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          Live activity
          <span className="size-2 animate-pulse rounded-pill bg-data-green" aria-label="updates automatically" />
        </CardTitle>
      </CardHeader>
      <CardContent>
        {items.length === 0 ? (
          <p className="py-6 text-sm text-ink-muted">No activity yet.</p>
        ) : (
          <ol className="flex flex-col gap-4">
            {items.map((item) => {
              const { icon: Icon, className } = KIND[item.kind] ?? KIND.info;
              return (
                <li key={item.id} className="flex gap-3">
                  <span className={cn("flex size-8 shrink-0 items-center justify-center rounded-pill", className)}>
                    <Icon size={16} strokeWidth={1.75} />
                  </span>
                  <div className="min-w-0 text-sm">
                    <p className="text-ink">
                      {item.booth_id && (
                        <Link href={`/booths/${item.booth_id}`} className="font-semibold hover:underline">
                          Booth {item.booth_number}
                        </Link>
                      )}
                      {item.booth_id && " · "}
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
        )}
      </CardContent>
    </Card>
  );
}
