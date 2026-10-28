"use client";
import Link from "next/link";
import {
  AlertTriangle, Loader2, MessageSquare, MessagesSquare, Users,
  type LucideIcon,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { plural } from "@/lib/format";
import type { DailySummaryItem } from "../types";

const KIND_ICON: Record<DailySummaryItem["kind"], LucideIcon> = {
  direct: MessageSquare,
  group: MessagesSquare,
  booth: Users,
};

type SummaryRowProps = {
  item: DailySummaryItem;
  retrying: boolean;
  onRetry: (threadId: number) => void;
};

export function SummaryRow({ item, retrying, onRetry }: SummaryRowProps) {
  const Icon = KIND_ICON[item.kind];
  return (
    <li className="flex gap-3 px-4 py-3">
      <span className="mt-0.5 flex size-8 shrink-0 items-center justify-center rounded-lg bg-page text-text-subtle" aria-hidden>
        <Icon size={16} strokeWidth={1.75} />
      </span>
      <div className="min-w-0 flex-1">
        <div className="flex flex-wrap items-baseline gap-x-2 gap-y-0.5">
          <Link
            href={`/messages?thread=${item.thread_id}`}
            className="text-sm font-medium text-text hover:text-primary hover:underline focus-visible:outline-2 focus-visible:outline-focus"
          >
            {item.title}
          </Link>
          <span className="text-xs text-text-subtlest">{plural(item.message_count, "message")}</span>
        </div>

        {item.status === "pending" && (
          <p className="mt-1 flex items-center gap-1.5 text-sm text-text-subtle" role="status">
            <Loader2 size={13} className="motion-safe:animate-spin" aria-hidden /> Generating summary…
          </p>
        )}

        {item.status === "failed" && (
          <div className="mt-1 flex flex-wrap items-center gap-2">
            <span className="flex items-center gap-1.5 text-sm text-text-subtle">
              <AlertTriangle size={13} className="text-warning" aria-hidden /> Couldn&apos;t generate a summary.
            </span>
            <Button
              variant="outline"
              size="xs"
              className="min-w-24"
              disabled={retrying}
              aria-busy={retrying}
              onClick={() => onRetry(item.thread_id)}
            >
              {retrying && <Loader2 size={13} className="motion-safe:animate-spin" aria-hidden />}
              {retrying ? "Retrying…" : "Retry"}
            </Button>
          </div>
        )}

        {item.status === "completed" && (
          <>
            <p className="mt-1 line-clamp-3 text-sm leading-snug text-text-subtle">{item.summary}</p>
            {item.bullets.length > 0 && (
              <ul className="mt-1.5 list-disc space-y-0.5 pl-4 text-xs leading-snug text-text-subtle">
                {item.bullets.map((bullet, index) => (
                  <li key={`${item.thread_id}-${index}`}><span className="line-clamp-1">{bullet}</span></li>
                ))}
              </ul>
            )}
          </>
        )}
      </div>
    </li>
  );
}
