"use client";
import { useQuery } from "@tanstack/react-query";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useMe } from "@/features/auth/hooks/useMe";
import { messagesApi } from "../api";
import { useConversation } from "./useConversation";

export function useMessages() {
  const router = useRouter();
  const pathname = usePathname();
  const params = useSearchParams();
  const { can } = useMe();
  const selectedId = Number(params.get("thread")) || null;
  const threads = useQuery({ queryKey: ["message-threads"], queryFn: messagesApi.threads, refetchInterval: 30_000 });
  const c = useConversation(selectedId);

  return {
    canSend: can("send_message"),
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
