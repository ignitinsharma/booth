"use client";

import { Fragment, useLayoutEffect, useRef, useState } from "react";
import { ChevronDown } from "lucide-react";
import { Button } from "@/components/ui/button";
import { messageDateKey, messageDateLabel, messageTime } from "../chat-format";
import type { Thread } from "../types";
import { MessageBubble } from "./MessageBubble";

type Pending = { key: number; body: string; failed: boolean; queued?: boolean };
type Props = { thread: Thread; pending: Pending[]; currentUserId?: number; onRetry: (key: number) => void };
type Seen = { threadId: number; ids: Set<number>; pendingKeys: Set<number>; pendingBodies: string[] };
type Entering = { threadId: number; ids: Set<number>; pendingKeys: Set<number> };

export function MessageList({ thread, pending, currentUserId, onRetry }: Props) {
  const scrollRef = useRef<HTMLOListElement>(null);
  const nearBottom = useRef(true);
  const previous = useRef<{ threadId: number } | null>(null);
  const seen = useRef<Seen | null>(null);
  const [newCount, setNewCount] = useState(0);
  const [entering, setEntering] = useState<Entering>({ threadId: thread.id, ids: new Set(), pendingKeys: new Set() });

  useLayoutEffect(() => {
    const element = scrollRef.current;
    if (!element) return;
    const prior = previous.current;
    const snapshot = seen.current;
    const sameThread = snapshot?.threadId === thread.id;
    const newIds = new Set(sameThread ? thread.messages.filter((message) => !snapshot.ids.has(message.id) && !(message.mine && snapshot.pendingBodies.includes(message.body))).map((message) => message.id) : []);
    const newPendingKeys = new Set(sameThread ? pending.filter((item) => !snapshot.pendingKeys.has(item.key)).map((item) => item.key) : []);
    const arrivalCount = newIds.size + newPendingKeys.size;
    seen.current = {
      threadId: thread.id,
      ids: new Set([...(sameThread ? snapshot.ids : []), ...thread.messages.map((message) => message.id)]),
      pendingKeys: new Set([...(sameThread ? snapshot.pendingKeys : []), ...pending.map((item) => item.key)]),
      pendingBodies: pending.map((item) => item.body),
    };
    setEntering({ threadId: thread.id, ids: newIds, pendingKeys: newPendingKeys });
    if (!prior || prior.threadId !== thread.id) {
      element.scrollTop = element.scrollHeight;
      nearBottom.current = true;
      setNewCount(0);
    } else if (arrivalCount > 0) {
      if (nearBottom.current) element.scrollTop = element.scrollHeight;
      else setNewCount((current) => current + arrivalCount);
    }
    previous.current = { threadId: thread.id };
  }, [thread.id, thread.messages, pending]);

  const scrollToBottom = () => {
    const element = scrollRef.current;
    if (!element) return;
    element.scrollTop = element.scrollHeight;
    nearBottom.current = true;
    setNewCount(0);
  };

  const all = [
    ...thread.messages.map((message) => ({
      key: `message-${message.id}`, body: message.body, mine: message.mine, sender: message.sender,
      senderKey: message.sender_id === null ? `deleted:${message.sender}` : String(message.sender_id),
      createdAt: message.created_at, animate: entering.threadId === thread.id && entering.ids.has(message.id),
      status: undefined as "sending" | "queued" | "failed" | undefined, retryKey: undefined as number | undefined,
    })),
    ...pending.map((item) => ({
      key: `pending-${item.key}`, body: item.body, mine: true, sender: "",
      senderKey: String(currentUserId ?? "self"), createdAt: new Date(item.key).toISOString(), animate: entering.threadId === thread.id && entering.pendingKeys.has(item.key),
      status: (item.failed ? "failed" : item.queued ? "queued" : "sending") as "sending" | "queued" | "failed",
      retryKey: item.key as number | undefined,
    })),
  ];

  return (
    <div className="relative min-h-0 flex-1">
      <ol
        ref={scrollRef}
        onScroll={(event) => {
          const element = event.currentTarget;
          nearBottom.current = element.scrollHeight - element.scrollTop - element.clientHeight < 96;
          if (nearBottom.current && newCount) setNewCount(0);
        }}
        className="flex h-full flex-col overflow-y-auto overscroll-contain bg-chat-canvas px-3 py-4 lg:px-5"
        aria-live="polite"
        aria-label="Messages"
      >
        {all.length === 0 && <li className="m-auto text-sm text-text-subtle">No messages yet, say hello 👋</li>}
        {all.map((item, index) => {
          const date = messageDateKey(item.createdAt, thread.timezone);
          const prior = all[index - 1];
          const priorDate = prior && messageDateKey(prior.createdAt, thread.timezone);
          const firstInGroup = !prior || priorDate !== date || prior.senderKey !== item.senderKey;
          return (
            <Fragment key={item.key}>
              {priorDate !== date && (
                <li className="my-3 flex justify-center">
                  <span className="rounded-full border border-border bg-surface px-3 py-1 text-xs text-text-subtle">{messageDateLabel(item.createdAt, thread.timezone)}</span>
                </li>
              )}
              <MessageBubble
                body={item.body}
                mine={item.mine}
                sender={thread.kind !== "direct" && !item.mine && firstInGroup ? item.sender : undefined}
                time={messageTime(item.createdAt, thread.timezone)}
                firstInGroup={firstInGroup}
                animate={item.animate}
                status={item.status}
                onRetry={item.retryKey === undefined ? undefined : () => onRetry(item.retryKey!)}
              />
            </Fragment>
          );
        })}
      </ol>
      {newCount > 0 && (
        <Button type="button" size="sm" onClick={scrollToBottom} className="absolute right-4 bottom-4 gap-1 rounded-full">
          <ChevronDown size={16} /> {newCount} new message{newCount === 1 ? "" : "s"}
        </Button>
      )}
    </div>
  );
}
