"use client";
import { ThreadList } from "@/features/messages/components/ThreadList";
import { SectionHeader } from "@/components/shared/SectionHeader";
import { Skeleton } from "@/components/ui/skeleton";
import { useFieldInbox } from "../hooks/useFieldMessages";

/** Messages page: unread conversations first, then everything — the same sections-and-pills shape as My tasks. */
export function FieldMessagesScreen() {
  const m = useFieldInbox();
  const unread = m.threads.filter((t) => t.unread > 0);
  const loaded = !m.loading && !m.error;

  return (
    <div className="flex flex-col gap-4">
      <h1 className="text-2xl font-medium tracking-tight text-text">Messages</h1>

      <div className="flex flex-wrap items-center gap-2">
        {m.loading ? (
          <div role="status" aria-label="Loading conversation counts" aria-busy="true" className="flex gap-2">
            <Skeleton aria-hidden="true" className="h-7 w-20 rounded-lg" />
            <Skeleton aria-hidden="true" className="h-7 w-28 rounded-lg" />
          </div>
        ) : <>
        <span className="inline-flex items-center gap-1.5 rounded-md border border-border bg-surface px-2.5 py-1 text-xs text-text-subtle">
          <span className="size-2 shrink-0 rounded-full bg-primary" aria-hidden />
          <span className="font-semibold tabular-nums text-text">{unread.length}</span> unread
        </span>
        <span className="inline-flex items-center gap-1.5 rounded-md border border-border bg-surface px-2.5 py-1 text-xs text-text-subtle">
          <span className="size-2 shrink-0 rounded-full bg-neutral-subtle" aria-hidden />
          <span className="font-semibold tabular-nums text-text">{m.threads.length}</span> conversations
        </span>
        </>}
      </div>

      {loaded && unread.length > 0 && (
        <section aria-labelledby="messages-unread" className="flex flex-col gap-2">
          <SectionHeader id="messages-unread" title="Unread" count={unread.length} />
          <ThreadList threads={unread} loading={false} error="" onRetry={m.retry} onOpen={m.open} variant="cards" />
        </section>
      )}

      <section aria-labelledby="messages-all" className="flex flex-col gap-2">
        <SectionHeader id="messages-all" title="All conversations" count={m.loading ? undefined : m.threads.length} />
        <ThreadList threads={m.threads} loading={m.loading} error={m.error} onRetry={m.retry} onOpen={m.open} variant="cards" />
      </section>
    </div>
  );
}
