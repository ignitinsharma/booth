"use client";
import Link from "next/link";
import {
  AlertTriangle, Loader2, MessageSquare, MessagesSquare, Sparkles, Users,
  type LucideIcon,
} from "lucide-react";
import { EmptyCard } from "@/components/shared/EmptyCard";
import { Gadget } from "@/components/shared/Gadget";
import { SkeletonList } from "@/components/skeleton/SkeletonList";
import { SkeletonRegion } from "@/components/skeleton/SkeletonRegion";
import { Button } from "@/components/ui/button";
import { plural } from "@/lib/format";
import { useDailySummaries } from "../hooks/useDailySummaries";
import type { DailySummaryItem } from "../types";

const KIND_ICON: Record<DailySummaryItem["kind"], LucideIcon> = {
  direct: MessageSquare,
  group: MessagesSquare,
  booth: Users,
};

function formatSummaryDate(iso: string): string {
  const [year, month, day] = iso.split("-").map(Number);
  if (!year || !month || !day) return iso;
  const date = new Date(year, month - 1, day);
  const now = new Date();
  const yesterday = new Date(now.getFullYear(), now.getMonth(), now.getDate() - 1);
  const label = date.toDateString() === yesterday.toDateString()
    ? "Yesterday"
    : date.toLocaleDateString(undefined, { weekday: "short" });
  return `${label}, ${day} ${date.toLocaleDateString(undefined, { month: "short" })}`;
}

function SummaryRow({ item, retrying, onRetry }: {
  item: DailySummaryItem;
  retrying: boolean;
  onRetry: (threadId: number) => void;
}) {
  const Icon = KIND_ICON[item.kind];
  return (
    <li className="flex gap-3 px-4 py-3">
      <span className="mt-0.5 flex size-8 shrink-0 items-center justify-center rounded-full bg-page text-text-subtle" aria-hidden>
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
            <Button variant="outline" size="xs" disabled={retrying} onClick={() => onRetry(item.thread_id)}>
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

export function DailySummaryGadget() {
  const s = useDailySummaries();
  if (!s.enabled) return null;

  const items = s.data?.items ?? [];
  const pendingRows = items.filter((item) => item.status === "pending");
  const meta = s.data
    ? `${formatSummaryDate(s.data.date)}${items.length ? ` · ${plural(items.length, "conversation")}` : ""}`
    : undefined;

  return (
    <Gadget
      title="Daily summary"
      meta={meta}
      padding="none"
      className="xl:col-span-8"
    >
      {s.isLoading ? (
        <SkeletonRegion label="Loading daily summaries" className="px-4 pb-2">
          <SkeletonList count={3} compact />
        </SkeletonRegion>
      ) : s.error ? (
        <div className="flex flex-col items-start gap-2 px-4 pb-3">
          <p className="text-sm text-text-subtle">Couldn&apos;t load summaries. {s.error}</p>
          <Button variant="outline" size="sm" onClick={s.refetch}>Try again</Button>
        </div>
      ) : items.length === 0 ? (
        <div className="px-4 pb-3">
          <EmptyCard icon={Sparkles} title="No conversations yesterday">
            Summaries appear after a day with messages.
          </EmptyCard>
        </div>
      ) : (
        <>
          <div
            role="region"
            aria-label="Daily conversation summaries"
            tabIndex={0}
            className="max-h-96 overflow-y-auto overscroll-contain border-t border-border [scrollbar-width:thin] focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-focus"
          >
            <ul className="divide-y divide-border">
              {items.map((item) => (
                <SummaryRow
                  key={item.thread_id}
                  item={item}
                  retrying={s.retryingId === item.thread_id}
                  onRetry={s.retry}
                />
              ))}
            </ul>
          </div>
          {s.pollExpired && pendingRows.length > 0 && (
            <div className="flex items-center justify-between gap-3 border-t border-border px-4 py-2">
              <p className="text-xs text-text-subtle">Still generating. You can check again.</p>
              <Button variant="outline" size="xs" onClick={s.resume}>Check again</Button>
            </div>
          )}
          <p className="border-t border-border px-4 py-2 text-xs text-text-subtlest">
            Generated by AI · verify important details
          </p>
        </>
      )}
    </Gadget>
  );
}
