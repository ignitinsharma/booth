"use client";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useState } from "react";
import { useMe } from "@/features/auth";
import { messagesApi } from "../api";
import type { ThreadSummary } from "../types";

type Pending = { key: number; body: string; failed: boolean };

export function useMessages() {
  const router = useRouter();
  const pathname = usePathname();
  const params = useSearchParams();
  const queryClient = useQueryClient();
  const { can } = useMe();
  const selectedId = Number(params.get("thread")) || null;
  const [draft, setDraft] = useState("");
  const [pending, setPending] = useState<Pending[]>([]);

  const threads = useQuery({ queryKey: ["message-threads"], queryFn: messagesApi.threads, refetchInterval: 30_000 });
  const thread = useQuery({
    queryKey: ["message-thread", selectedId],
    queryFn: async () => {
      const t = await messagesApi.thread(selectedId!);
      // opening a conversation marks it read: refresh the unread counts, but only if it had any
      const summary = queryClient.getQueryData<ThreadSummary[]>(["message-threads"])?.find((x) => x.id === selectedId);
      if (!summary || summary.unread > 0) {
        queryClient.invalidateQueries({ queryKey: ["message-threads"] });
        queryClient.invalidateQueries({ queryKey: ["nav-counts"] });
      }
      return t;
    },
    enabled: selectedId !== null,
    refetchInterval: 10_000,
  });

  const send = useMutation({
    mutationFn: ({ body }: Pending) => messagesApi.reply(selectedId!, body),
    onSuccess: async (_, sent) => {
      await queryClient.invalidateQueries({ queryKey: ["message-thread", selectedId] });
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

  const open = (id: number | null) => {
    setPending([]);
    router.replace(id ? `${pathname}?thread=${id}` : pathname, { scroll: false });
  };

  return {
    canSend: can("send_message"),
    // list
    threadsLoading: threads.isPending,
    threadsError: threads.error?.message ?? "",
    retryThreads: () => threads.refetch(),
    threads: (threads.data ?? []).map((t) => ({ ...t, selected: t.id === selectedId })),
    open,
    selectedId,
    // conversation
    threadLoading: selectedId !== null && thread.isPending,
    threadError: thread.error?.message ?? "",
    retryThread: () => thread.refetch(),
    thread: thread.data,
    pending,
    retry: (key: number) => {
      const item = pending.find((x) => x.key === key);
      if (!item) return;
      setPending((p) => p.map((x) => (x.key === key ? { ...x, failed: false } : x)));
      send.mutate({ ...item, failed: false });
    },
    // composer
    draft,
    setDraft,
    canSubmit: draft.trim() !== "" && selectedId !== null,
    submit: (event?: React.FormEvent) => {
      event?.preventDefault();
      const body = draft.trim();
      if (!body || selectedId === null) return;
      setDraft("");
      sendBody(body);
    },
    // Enter sends, Shift+Enter makes a new line
    onComposerKey: (event: React.KeyboardEvent) => {
      if (event.key === "Enter" && !event.shiftKey && !event.nativeEvent.isComposing) {
        event.preventDefault();
        const body = draft.trim();
        if (body && selectedId !== null) {
          setDraft("");
          sendBody(body);
        }
      }
    },
  };
}
