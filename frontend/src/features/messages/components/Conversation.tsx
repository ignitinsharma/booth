"use client";
import { ArrowLeft, ArrowUpRight, MessageCircle, SendHorizontal } from "lucide-react";
import { EmptyState } from "@/components/shared/EmptyState";
import { Button } from "@/components/ui/button";
import { ButtonLink } from "@/components/ui/button-link";
import { Skeleton } from "@/components/ui/skeleton";
import { Textarea } from "@/components/ui/textarea";
import { useStickToBottom } from "@/hooks/useStickToBottom";
import { cn } from "@/lib/utils";
import type { Thread } from "../types";

type Props = {
  thread: Thread | undefined;
  loading: boolean;
  error: string;
  onRetryLoad: () => void;
  pending: { key: number; body: string; failed: boolean; queued?: boolean }[];
  onRetrySend: (key: number) => void;
  onBack: () => void;
  canSend: boolean;
  draft: string;
  onDraft: (v: string) => void;
  onKey: (e: React.KeyboardEvent) => void;
  onSubmit: (e: React.FormEvent) => void;
  canSubmit: boolean;
  /** Leaders get an "Open booth" link; the field app has no booth page to open. */
  boothLink?: boolean;
  /** The leaders' inbox shows the list beside the conversation on wide screens; the field app never does. */
  alwaysShowBack?: boolean;
};

function Bubble({ mine, sender, body, meta, failed }: { mine: boolean; sender?: string; body: string; meta: React.ReactNode; failed?: boolean }) {
  return (
    <li className={cn("flex max-w-[85%] flex-col gap-1", mine ? "items-end self-end" : "items-start")}>
      {sender && <span className="px-1 text-xs font-medium text-text-subtle">{sender}</span>}
      <p
        className={cn(
          "rounded-lg px-4 py-2.5 text-sm whitespace-pre-wrap",
          mine ? "rounded-br-md bg-primary text-text-inverse" : "rounded-bl-md border border-border/60 bg-surface text-text",
          failed && "opacity-60"
        )}
      >
        {body}
      </p>
      <span className="px-1 text-xs text-text-subtlest">{meta}</span>
    </li>
  );
}

/** One conversation: header, bubbles (oldest at the top), composer. */
export function Conversation(p: Props) {
  const count = (p.thread?.messages.length ?? 0) + p.pending.length;
  const scrollRef = useStickToBottom<HTMLOListElement>(`${p.thread?.id}-${count}`);

  return (
    <div className="flex h-full min-h-0 flex-col">
      <div className="flex items-center gap-3 border-b border-border/60 px-5 py-4">
        <button onClick={p.onBack} aria-label="Back to conversations" className={cn("-ml-1 rounded-md p-1 text-text-subtle hover:text-text", !p.alwaysShowBack && "lg:hidden")}>
          <ArrowLeft size={20} strokeWidth={1.75} />
        </button>
        {p.thread ? (
          <div className="min-w-0 flex-1">
            <p className="truncate text-base font-semibold text-text">{p.thread.title}</p>
            <p className="truncate text-xs text-text-subtle">{p.thread.subtitle}</p>
          </div>
        ) : (
          <div className="flex-1 space-y-1.5">
            <Skeleton className="h-4 w-40 rounded-md" />
            <Skeleton className="h-3 w-56 rounded-md" />
          </div>
        )}
        {p.boothLink !== false && p.thread?.booth_id && (
          <ButtonLink variant="outline" size="sm" href={`/booths/${p.thread.booth_id}`}>
            Open booth <ArrowUpRight />
          </ButtonLink>
        )}
      </div>

      <ol ref={scrollRef} className="flex min-h-0 flex-1 flex-col gap-4 overflow-y-auto px-5 py-5" aria-live="polite">
        {p.error ? (
          <li className="m-auto flex flex-col items-center gap-2 text-sm">
            <span className="text-text">Couldn&apos;t load this conversation</span>
            <button onClick={p.onRetryLoad} className="font-medium text-text underline underline-offset-4">Try again</button>
          </li>
        ) : p.loading ? (
          [0, 1, 2, 3].map((i) => (
            <li key={i} aria-busy className={cn("w-2/3", i % 2 && "self-end")}>
              <Skeleton className="h-12 rounded-lg" />
            </li>
          ))
        ) : (
          <>
            {p.thread?.messages.length === 0 && p.pending.length === 0 && (
              <li className="m-auto w-full max-w-sm"><EmptyState size="compact" icon={MessageCircle} title="No messages yet." description="Say hello." /></li>
            )}
            {p.thread?.messages.map((m) => (
              <Bubble key={m.id} mine={m.mine} sender={m.mine ? undefined : m.sender} body={m.body} meta={m.when} />
            ))}
            {p.pending.map((m) => (
              <Bubble
                key={m.key}
                mine
                body={m.body}
                failed={m.failed}
                meta={
                  m.failed ? (
                    <span className="text-danger">
                      Not sent ·{" "}
                      <button onClick={() => p.onRetrySend(m.key)} className="font-medium underline underline-offset-2">
                        Retry
                      </button>
                    </span>
                  ) : m.queued ? (
                    "Waiting for signal"
                  ) : (
                    "Sending…"
                  )
                }
              />
            ))}
          </>
        )}
      </ol>

      {p.canSend && (
        <form onSubmit={p.onSubmit} className="flex items-end gap-2 border-t border-border/60 p-3">
          <Textarea
            value={p.draft}
            onChange={(e) => p.onDraft(e.target.value)}
            onKeyDown={p.onKey}
            placeholder="Type a message…"
            aria-label="Message"
            rows={1}
            disabled={p.loading || !!p.error}
            className="max-h-36 min-h-12 rounded-lg py-3"
          />
          <Button type="submit" size="icon" aria-label="Send" disabled={!p.canSubmit || p.loading} className="size-12 shrink-0 rounded-full">
            <SendHorizontal />
          </Button>
        </form>
      )}
    </div>
  );
}
