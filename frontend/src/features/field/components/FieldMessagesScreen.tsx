"use client";
import { ThreadList } from "@/features/messages";
import { SectionHeader } from "@/components/shared/SectionHeader";
import { Card } from "@/components/ui/card";
import { useFieldInbox } from "../hooks/useFieldMessages";

/** Messages page: unread conversations first, then everything, in the same row style as the popover. */
export function FieldMessagesScreen() {
  const m = useFieldInbox();
  const unread = m.threads.filter((t) => t.unread > 0);
  const loaded = !m.loading && !m.error;

  return (
    <div className="flex flex-col gap-4">
      <h1 className="text-2xl font-medium tracking-tight text-text">Messages</h1>

      <div className="flex flex-wrap items-center gap-2">
        <span className="inline-flex items-center gap-1.5 rounded-md border border-border bg-surface px-2.5 py-1 text-xs text-text-subtle">
          <span className="size-2 shrink-0 rounded-full bg-primary" aria-hidden />
          <span className="font-semibold tabular-nums text-text">{unread.length}</span> unread
        </span>
        <span className="inline-flex items-center gap-1.5 rounded-md border border-border bg-surface px-2.5 py-1 text-xs text-text-subtle">
          <span className="size-2 shrink-0 rounded-full bg-neutral-subtle" aria-hidden />
          <span className="font-semibold tabular-nums text-text">{m.threads.length}</span> conversations
        </span>
      </div>

      {loaded && unread.length > 0 && (
        <section aria-labelledby="messages-unread" className="flex flex-col gap-2">
          <SectionHeader id="messages-unread" title="Unread" count={unread.length} />
          <Card size="sm" className="gap-0 py-0">
            <ThreadList threads={unread} loading={false} error="" onRetry={m.retry} onOpen={m.open} />
          </Card>
        </section>
      )}

      <section aria-labelledby="messages-all" className="flex flex-col gap-2">
        <SectionHeader id="messages-all" title="All conversations" count={m.threads.length} />
        <Card size="sm" className="gap-0 py-0">
          <ThreadList threads={m.threads} loading={m.loading} error={m.error} onRetry={m.retry} onOpen={m.open} />
        </Card>
      </section>
    </div>
  );
}
