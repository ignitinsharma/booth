"use client";
import { useInfiniteQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { useMe } from "@/features/auth/hooks/useMe";
import { plural } from "@/lib/format";
import { ANNOUNCE_PRIORITY } from "@/lib/status";
import { announcementsApi } from "../api";
import type { Announcement } from "../types";

const PAGE_SIZE = 20;

export function useAnnouncements() {
  const queryClient = useQueryClient();
  const { can } = useMe();
  const fresh = useInfiniteQuery({
    queryKey: ["announcements", "new"],
    queryFn: ({ pageParam }) => announcementsApi.list("new", pageParam ?? undefined),
    initialPageParam: null as number | null,
    getNextPageParam: (last) => last.length === PAGE_SIZE ? last.at(-1)?.id : undefined,
  });
  const history = useInfiniteQuery({
    queryKey: ["announcements", "read"],
    queryFn: ({ pageParam }) => announcementsApi.list("read", pageParam ?? undefined),
    initialPageParam: null as number | null,
    getNextPageParam: (last) => last.length === PAGE_SIZE ? last.at(-1)?.id : undefined,
  });

  const remind = useMutation({
    mutationFn: announcementsApi.remind,
    onSuccess: () => Promise.all(["announcements", "message-threads"].map((key) => queryClient.invalidateQueries({ queryKey: [key] }))),
  });
  const read = useMutation({
    mutationFn: announcementsApi.read,
    onSuccess: () => Promise.all(["announcements", "nav-counts"].map((key) => queryClient.invalidateQueries({ queryKey: [key] }))),
  });

  const decorate = (items: Announcement[]) => items.map((a) => {
    const outstanding = Math.max(0, a.recipients - a.acknowledged);
    return {
      ...a,
      priorityChip: ANNOUNCE_PRIORITY[a.priority],
      meta: [a.audience, a.when, a.created_by].filter(Boolean).join(" · "),
      percent: a.recipients ? Math.round((100 * a.acknowledged) / a.recipients) : 0,
      progressText: a.require_ack
        ? `${a.acknowledged} / ${a.recipients} acknowledged`
        : `No acknowledgement needed · ${plural(a.recipients, "recipient")}`,
      allDone: a.require_ack && a.recipients > 0 && outstanding === 0,
      outstanding: a.require_ack ? outstanding : 0,
      remindLabel: `Remind ${plural(outstanding, "person", "people")}`,
    };
  });

  return {
    isLoading: fresh.isPending || history.isPending,
    error: fresh.error?.message ?? history.error?.message ?? "",
    retry: () => { void fresh.refetch(); void history.refetch(); },
    canAnnounce: can("announce"),
    markRead: (id: number) => read.mutate(id),
    readingId: read.isPending ? read.variables : null,
    readError: read.error?.message ?? "",
    remind: (id: number) => remind.mutate(id),
    remindingId: remind.isPending ? remind.variables : null,
    // the confirmation line stays on the card that was just reminded
    reminded: remind.isSuccess ? { id: remind.variables, count: remind.data.reminded } : null,
    remindError: remind.error?.message ?? "",
    fresh: decorate(fresh.data?.pages.flat() ?? []),
    history: decorate(history.data?.pages.flat() ?? []),
    loadMoreFresh: () => void fresh.fetchNextPage(),
    loadMoreHistory: () => void history.fetchNextPage(),
    moreFresh: fresh.hasNextPage,
    moreHistory: history.hasNextPage,
    loadingFresh: fresh.isFetchingNextPage,
    loadingHistory: history.isFetchingNextPage,
  };
}
