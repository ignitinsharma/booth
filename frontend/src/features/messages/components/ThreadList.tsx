import { MessageSquare, Users } from "lucide-react";
import { EmptyCard } from "@/components/shared/EmptyCard";
import { Skeleton } from "@/components/ui/skeleton";
import { cn } from "@/lib/utils";
import type { ThreadSummary } from "../types";

type Props = {
  threads: (ThreadSummary & { selected: boolean })[];
  loading: boolean;
  error: string;
  onRetry: () => void;
  onOpen: (id: number) => void;
  /** "cards" matches the task list: white card, primary left bar, gap-2. */
  variant?: "plain" | "cards";
};

/** Conversation list: booth teams and direct threads, newest first. */
export function ThreadList({ threads, loading, error, onRetry, onOpen, variant = "plain" }: Props) {
  const cards = variant === "cards";
  if (loading) {
    return (
      <div role="status" aria-busy="true" aria-label="Loading conversations" className={cards ? "flex flex-col gap-2" : "flex flex-col p-2"}>
        {Array.from({ length: 6 }, (_, i) => (
          <div key={i} aria-hidden="true" className={cn(
            "flex min-h-16 items-start gap-3 px-3 py-3",
            cards ? "rounded-lg border border-border bg-surface px-4" : "rounded-lg"
          )}>
            <Skeleton className="size-8 shrink-0 rounded-lg" />
            <div className="min-w-0 flex-1 space-y-2">
              <div className="flex items-center justify-between gap-3">
                <Skeleton className="h-4 w-32 max-w-2/3" />
                <Skeleton className="h-3 w-10 shrink-0" />
              </div>
              <Skeleton className="h-3 w-44 max-w-3/4" />
            </div>
          </div>
        ))}
      </div>
    );
  }
  if (error) {
    return (
      <div className="flex flex-col items-start gap-2 p-4 text-sm">
        <p className="text-text">Couldn&apos;t load conversations</p>
        <button onClick={onRetry} className="font-medium text-text underline underline-offset-4">Try again</button>
      </div>
    );
  }
  if (threads.length === 0) return <EmptyCard className="m-2" icon={MessageSquare}>No conversations yet.</EmptyCard>;

  return (
    <ul className={cards ? "flex flex-col gap-2" : "flex flex-col p-2"}>
      {threads.map((t) => {
        const Icon = t.kind === "booth" ? Users : MessageSquare;
        return (
          <li key={t.id}>
            <button
              onClick={() => onOpen(t.id)}
              aria-current={t.selected ? "true" : undefined}
              className={cn(
                "flex w-full items-start gap-3 text-left transition-colors hover:bg-surface-hover focus-visible:outline-2 focus-visible:outline-focus",
                cards
                  ? "rounded-lg border border-border border-l-2 border-l-primary bg-surface px-4 py-3"
                  : "rounded-md px-3 py-3",
                t.selected && "bg-neutral-subtle"
              )}
            >
              <span className="mt-0.5 flex size-8 shrink-0 items-center justify-center rounded-md bg-neutral-subtle text-text-subtle">
                <Icon size={16} strokeWidth={1.75} />
              </span>
              <span className="min-w-0 flex-1">
                <span className="flex items-baseline justify-between gap-2">
                  <span className={cn("truncate text-sm text-text", t.unread ? "font-semibold" : "font-medium")}>{t.title}</span>
                  <span className="shrink-0 text-xs text-text-subtlest">{t.when}</span>
                </span>
                <span className="flex items-center justify-between gap-2">
                  <span className="truncate text-xs text-text-subtle">{t.last ?? t.subtitle}</span>
                  {t.unread > 0 && (
                    <span className="shrink-0 rounded-md bg-primary px-1.5 py-0.5 text-xs font-medium tabular-nums text-text-inverse">
                      {t.unread}
                    </span>
                  )}
                </span>
              </span>
            </button>
          </li>
        );
      })}
    </ul>
  );
}
