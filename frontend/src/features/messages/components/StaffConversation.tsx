"use client";

import Link from "next/link";
import { ArrowLeft, ArrowUpRight, SendHorizontal } from "lucide-react";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { SkeletonLine } from "@/components/skeleton/SkeletonLine";
import { initials } from "../chat-format";
import type { Thread } from "../types";
import { MessageList } from "./MessageList";

type Pending = { key: number; body: string; failed: boolean; queued?: boolean };
type Props = {
  thread: Thread | undefined;
  error: string;
  onRetryLoad: () => void;
  pending: Pending[];
  onRetrySend: (key: number) => void;
  onBack: () => void;
  canSend: boolean;
  currentUserId?: number;
  draft: string;
  onDraft: (value: string) => void;
  onKey: (event: React.KeyboardEvent) => void;
  onSubmit: (event: React.FormEvent) => void;
  canSubmit: boolean;
  showBoothLink: boolean;
  headerAction?: React.ReactNode;
};

export function StaffConversation(p: Props) {
  return (
    <div className="flex h-full min-h-0 flex-col bg-surface">
      <div className="flex shrink-0 items-center gap-3 border-b border-border bg-surface px-4 py-3">
        <Button type="button" variant="ghost" size="icon" aria-label="Back to conversations" onClick={p.onBack} className="-ml-2 lg:hidden"><ArrowLeft size={20} /></Button>
        {p.thread ? (
          <>
            <Avatar size="lg"><AvatarFallback className="bg-neutral-subtle text-text">{initials(p.thread.title)}</AvatarFallback></Avatar>
            <div className="min-w-0 flex-1">
              <p className="truncate text-sm font-semibold text-text">{p.thread.title}</p>
              <p className="truncate text-xs text-text-subtle">{p.thread.subtitle}</p>
            </div>
            {p.showBoothLink && p.thread.booth_id && (
              <Button variant="outline" size="sm" nativeButton={false} render={<Link href={`/booths/${p.thread.booth_id}`} />}>
                Open booth <ArrowUpRight size={16} />
              </Button>
            )}
            {p.headerAction}
          </>
        ) : (
          <div className="min-w-0 flex-1 space-y-2"><SkeletonLine className="h-4 w-40" /><SkeletonLine className="h-3 w-24" /></div>
        )}
      </div>

      {p.error ? (
        <div className="flex min-h-0 flex-1 flex-col items-center justify-center gap-2 bg-chat-canvas text-sm">
          <p>Couldn&apos;t load this conversation</p>
          <Button type="button" variant="outline" onClick={p.onRetryLoad}>Try again</Button>
        </div>
      ) : p.thread ? (
        <MessageList thread={p.thread} pending={p.pending} currentUserId={p.currentUserId} onRetry={p.onRetrySend} />
      ) : <div className="min-h-0 flex-1 bg-chat-canvas" />}

      {p.canSend && (
        <form onSubmit={p.onSubmit} className="flex shrink-0 items-end gap-2 border-t border-border bg-surface p-3">
          <Textarea
            value={p.draft}
            onChange={(event) => p.onDraft(event.target.value)}
            onKeyDown={p.onKey}
            placeholder="Type a message…"
            aria-label="Message"
            rows={1}
            disabled={!!p.error}
            className="field-sizing-content min-h-10 max-h-[8.5rem] overflow-y-auto rounded-lg px-3 py-2 text-base lg:text-sm"
          />
          <Button type="submit" size="icon" aria-label="Send" disabled={!p.canSubmit || !!p.error} className="size-10 shrink-0 rounded-full">
            <SendHorizontal size={18} />
          </Button>
        </form>
      )}
    </div>
  );
}
