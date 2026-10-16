"use client";
import { useQuery } from "@tanstack/react-query";
import { useParams, useRouter } from "next/navigation";
import { messagesApi, useConversation } from "@/features/messages";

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
    open: (id: number) => router.push(`/m/messages/${id}`),
  };
}

export function useFieldThread() {
  const router = useRouter();
  const id = Number(useParams<{ id: string }>().id);
  const c = useConversation(Number.isInteger(id) ? id : null, FIELD_UNREAD);
  return { ...c, notFound: !Number.isInteger(id) || c.notFound, back: () => router.push("/m/messages") };
}
