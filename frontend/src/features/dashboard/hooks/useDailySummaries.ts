"use client";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useEffect, useState } from "react";
import { toastManager } from "@/components/ui/ToastProvider";
import { useMe } from "@/features/auth/hooks/useMe";
import { dailySummariesApi } from "../api";

export function useDailySummaries() {
  const { me } = useMe();
  const enabled = me?.summary_enabled === true;
  const [expiredFor, setExpiredFor] = useState<string | null>(null);
  const [pollCycle, setPollCycle] = useState(0);
  const queryClient = useQueryClient();

  const query = useQuery({
    queryKey: ["daily-summaries"],
    queryFn: dailySummariesApi.get,
    enabled,
  });

  const { refetch } = query;
  const pending = query.data?.pending ?? 0;
  const pollKey = `${query.data?.date ?? ""}:${pending}:${pollCycle}`;
  const pollExpired = pending > 0 && expiredFor === pollKey;
  useEffect(() => {
    if (!pending) return;
    const timer = window.setTimeout(() => setExpiredFor(pollKey), 3 * 60 * 1000);
    return () => window.clearTimeout(timer);
  }, [pending, pollKey]);

  useEffect(() => {
    if (!enabled || !pending || pollExpired) return;
    const timer = window.setInterval(() => { void refetch(); }, 4_000);
    return () => window.clearInterval(timer);
  }, [enabled, pending, pollExpired, refetch]);

  const retry = useMutation({
    mutationFn: ({ threadId, date }: { threadId: number; date: string }) =>
      dailySummariesApi.generate(threadId, date),
    onSuccess: () => {
      toastManager.add({ title: "Generating summary", description: "This can take a moment.", type: "success" });
      void queryClient.invalidateQueries({ queryKey: ["daily-summaries"] });
    },
    onError: (error: Error) => toastManager.add({
      title: "Couldn't generate summary", description: error.message, type: "error",
    }),
  });

  return {
    enabled,
    data: query.data,
    isLoading: enabled && query.isPending,
    error: query.data ? "" : query.error?.message ?? "",
    retryingId: retry.isPending ? retry.variables?.threadId : undefined,
    retry: (threadId: number) => {
      const date = query.data?.date;
      if (date) retry.mutate({ threadId, date });
    },
    pollExpired,
    resume: () => {
      setPollCycle((cycle) => cycle + 1);
      void refetch();
    },
    refetch: () => void refetch(),
  };
}
