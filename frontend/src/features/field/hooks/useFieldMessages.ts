"use client";
import { useQuery } from "@tanstack/react-query";
import { useParams, useRouter } from "next/navigation";
import { useEffect } from "react";
import { messagesApi } from "@/features/messages/api";
import { useConversation } from "@/features/messages/hooks/useConversation";
import { fieldActions } from "../api";
import { useOfflineQueue } from "../offline/useOfflineQueue";

// the field app's unread badge and home tile read these
const FIELD_UNREAD = ["field-badges", "field-home"];

export function useFieldInbox() {
  const router = useRouter();
  const threads = useQuery({ queryKey: ["message-threads"], queryFn: messagesApi.threads, refetchInterval: 30_000 });
  return {
    loading: threads.isPending,
    error: threads.error?.message ?? "",
    retry: () => threads.refetch(),
    threads: (threads.data ?? []).map((t) => ({ ...t, selected: false })),
    open: (id: number) => router.push(`/user/messages/${id}`),
  };
}

export function useFieldThread() {
  const router = useRouter();
  const id = Number(useParams<{ id: string }>().id);
  const q = useOfflineQueue();
  const c = useConversation(Number.isInteger(id) ? id : null, FIELD_UNREAD, (threadId, body) => q.sendOrQueue(fieldActions.reply(threadId, body)));
  // once the queue has sent this conversation's messages, the server's copies replace the "waiting" bubbles
  const waitingHere = q.items.some((i) => i.path === `/messages/threads/${id}`);
  const { dropQueued } = c;
  useEffect(() => {
    if (!waitingHere) dropQueued();
  }, [waitingHere, dropQueued]);
  return { ...c, notFound: !Number.isInteger(id) || c.notFound, back: () => router.back() };
}
