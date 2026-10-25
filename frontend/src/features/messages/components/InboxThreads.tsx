"use client";

import { useState } from "react";
import { MessageSquare } from "lucide-react";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { Input } from "@/components/ui/input";
import { EmptyCard } from "@/components/shared/EmptyCard";
import { SkeletonList } from "@/components/skeleton/SkeletonList";
import { SkeletonRegion } from "@/components/skeleton/SkeletonRegion";
import { cn } from "@/lib/utils";
import { initials } from "../chat-format";
import type { ThreadSummary } from "../types";

type Props = {
  threads: (ThreadSummary & { selected: boolean })[];
  loading: boolean;
  error: string;
  onRetry: () => void;
  onOpen: (id: number) => void;
};

export function InboxThreads({ threads, loading, error, onRetry, onOpen }: Props) {
  const [query, setQuery] = useState("");
  const needle = query.toLocaleLowerCase().replace(/\s+/g, "");
  const visible = threads.filter((thread) => `${thread.title} ${thread.subtitle}`.toLocaleLowerCase().replace(/\s+/g, "").includes(needle));

  return (
    <div className="flex h-full min-h-0 flex-col bg-surface">
      <div className="shrink-0 border-b border-border p-4">
        <Input aria-label="Search name or phone" value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Search name or phone" />
      </div>
      <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain p-2">
        {loading ? (
          <SkeletonRegion label="Loading conversations"><SkeletonList count={6} /></SkeletonRegion>
        ) : error ? (
          <div className="flex flex-col items-start gap-2 p-4 text-sm">
            <p className="text-text">Couldn&apos;t load conversations</p>
            <button type="button" onClick={onRetry} className="font-medium text-text underline underline-offset-4">Try again</button>
          </div>
        ) : threads.length === 0 ? (
          <EmptyCard icon={MessageSquare}>No conversations yet.</EmptyCard>
        ) : visible.length === 0 ? (
          <p className="flex h-full items-center justify-center px-4 text-center text-sm text-text-subtle">No conversations match your search.</p>
        ) : (
          <ul className="flex flex-col">
            {visible.map((thread) => (
              <li key={thread.id}>
                <button
                  type="button"
                  onClick={() => onOpen(thread.id)}
                  aria-current={thread.selected ? "true" : undefined}
                  className={cn(
                    "flex w-full items-start gap-3 rounded-lg px-3 py-3 text-left transition-colors hover:bg-surface-hover focus-visible:outline-2 focus-visible:outline-focus",
                    thread.selected && "bg-primary-subtle"
                  )}
                >
                  <Avatar size="lg"><AvatarFallback className="bg-neutral-subtle text-text">{initials(thread.title)}</AvatarFallback></Avatar>
                  <span className="min-w-0 flex-1">
                    <span className="flex items-baseline justify-between gap-2">
                      <span className={cn("truncate text-sm text-text", thread.unread ? "font-semibold" : "font-medium")}>{thread.title}</span>
                      <span className="shrink-0 text-xs text-text-subtlest">{thread.when}</span>
                    </span>
                    <span className="mt-1 flex items-center justify-between gap-2">
                      <span className="truncate text-xs text-text-subtle">{thread.last ?? thread.subtitle}</span>
                      {thread.unread > 0 && <span className="rounded-full bg-primary px-2 py-0.5 text-xs font-medium tabular-nums text-text-inverse">{thread.unread}</span>}
                    </span>
                  </span>
                </button>
              </li>
            ))}
          </ul>
        )}
      </div>
    </div>
  );
}
