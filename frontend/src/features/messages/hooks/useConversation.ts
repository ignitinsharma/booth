"use client";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { ApiError } from "@/lib/api";
import { messagesApi } from "../api";
import type { ThreadSummary } from "../types";

type Pending = { key: number; body: string; failed: boolean; queued?: boolean };

/** Optional way to send: the field app routes replies through its offline queue (`queued: true` = kept on the phone). */
type Sender = (threadId: number, body: string) => Promise<{ queued: boolean }>;

/**
 * One open conversation: loads it (polling for new messages), marks it read, and sends replies that show
 * straight away and are confirmed in the background. Shared by the leaders' inbox and the field app.
 * `alsoRefresh` names extra queries that show unread counts (e.g. the field app's badge).
 */
export function useConversation(threadId: number | null, alsoRefresh: string[] = [], sender?: Sender) {
  const queryClient = useQueryClient();
  const [draft, setDraft] = useState("");
  const [pending, setPending] = useState<Pending[]>([]);

  const thread = useQuery({
    queryKey: ["message-thread", threadId],
    queryFn: async () => {
      const t = await messagesApi.thread(threadId!);
      // opening a conversation marks it read: refresh the unread counts, but only if it had any
      const summary = queryClient.getQueryData<ThreadSummary[]>(["message-threads"])?.find((x) => x.id === threadId);
      if (!summary || summary.unread > 0) {
        for (const key of ["message-threads", "nav-counts", ...alsoRefresh]) queryClient.invalidateQueries({ queryKey: [key] });
      }
      return t;
    },
    enabled: threadId !== null,
    refetchInterval: 10_000,
  });

  const send = useMutation({
    mutationFn: async ({ body }: Pending) => (sender ? sender(threadId!, body) : messagesApi.reply(threadId!, body).then(() => ({ queued: false }))),
    onSuccess: async (res, sent) => {
      if (res.queued) {
        // no signal: keep the bubble, marked as waiting, until the queue has sent it
        setPending((p) => p.map((x) => (x.key === sent.key ? { ...x, queued: true } : x)));
        return;
      }
      await queryClient.invalidateQueries({ queryKey: ["message-thread", threadId] });
      setPending((p) => p.filter((x) => x.key !== sent.key));
      queryClient.invalidateQueries({ queryKey: ["message-threads"] });
    },
    onError: (_, sent) => setPending((p) => p.map((x) => (x.key === sent.key ? { ...x, failed: true } : x))),
  });

  const sendBody = (body: string) => {
    const item = { key: Date.now(), body, failed: false };
    setPending((p) => [...p, item]); // shown straight away, confirmed in the background
    send.mutate(item);
  };
  const sendDraft = () => {
    const body = draft.trim();
    if (!body || threadId === null) return;
    setDraft("");
    sendBody(body);
  };

  return {
    threadLoading: threadId !== null && thread.isPending,
    threadError: thread.error?.message ?? "",
    notFound: thread.error instanceof ApiError && thread.error.status === 404,
    retryThread: () => thread.refetch(),
    thread: thread.data,
    pending,
    clearPending: () => setPending([]),
    /** The offline queue has sent them: the real messages come with the next load. */
    dropQueued: () => setPending((p) => (p.some((x) => x.queued) ? p.filter((x) => !x.queued) : p)),
    retry: (key: number) => {
      const item = pending.find((x) => x.key === key);
      if (!item) return;
      setPending((p) => p.map((x) => (x.key === key ? { ...x, failed: false } : x)));
      send.mutate({ ...item, failed: false });
    },
    draft,
    setDraft,
    canSubmit: draft.trim() !== "" && threadId !== null,
    submit: (event?: React.FormEvent) => {
      event?.preventDefault();
      sendDraft();
    },
    // Enter sends, Shift+Enter makes a new line
    onComposerKey: (event: React.KeyboardEvent) => {
      if (event.key === "Enter" && !event.shiftKey && !event.nativeEvent.isComposing) {
        event.preventDefault();
        sendDraft();
      }
    },
  };
}
