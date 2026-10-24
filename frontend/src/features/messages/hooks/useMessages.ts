"use client";
import { useQuery } from "@tanstack/react-query";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useEffect } from "react";
import { useMe } from "@/features/auth/hooks/useMe";
import { fieldActions } from "@/features/field/api";
import { useOfflineQueue } from "@/features/field/offline/useOfflineQueue";
import { messagesApi } from "../api";
import { useConversation } from "./useConversation";

export function useMessages() {
  const router = useRouter();
  const pathname = usePathname();
  const params = useSearchParams();
  const { can, me } = useMe();
  const offline = useOfflineQueue();
  const isField = me?.role === "field";
  const selectedId = Number(params.get("thread")) || null;
  const threads = useQuery({ queryKey: ["message-threads"], queryFn: messagesApi.threads, refetchInterval: 30_000 });
  const c = useConversation(
    selectedId,
    isField ? ["field-badges", "field-home"] : [],
    isField ? (threadId, body) => offline.sendOrQueue(fieldActions.reply(threadId, body)) : undefined,
  );
  const { dropQueued } = c;
  const waitingHere = isField && offline.items.some((item) => item.path === `/messages/threads/${selectedId}`);

  useEffect(() => {
    if (isField && !waitingHere) dropQueued();
  }, [isField, waitingHere, dropQueued]);

  return {
    isField,
    canSend: can("send_message"),
    canStart: !isField && can("send_message"),
    currentUserId: me?.id,
    // list
    threadsLoading: threads.isPending,
    threadsError: threads.error?.message ?? "",
    retryThreads: () => threads.refetch(),
    threads: (threads.data ?? []).map((t) => ({ ...t, selected: t.id === selectedId })),
    open: (id: number | null) => {
      c.clearPending();
      router.replace(id ? `${pathname}?thread=${id}` : pathname, { scroll: false });
    },
    selectedId,
    // conversation + composer
    ...c,
  };
}
