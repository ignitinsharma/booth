"use client";
import { useInfiniteQuery } from "@tanstack/react-query";
import { fieldApi } from "../api";
import { useFieldAnnouncementRead } from "./useFieldAnnouncementRead";

const PAGE_SIZE = 20;

export function useFieldAnnouncements() {
  const fresh = useInfiniteQuery({
    queryKey: ["field-announcements", "new"],
    queryFn: ({ pageParam }) => fieldApi.announcements("new", pageParam ?? undefined),
    initialPageParam: null as number | null,
    getNextPageParam: (last) => last.length === PAGE_SIZE ? last.at(-1)?.id : undefined,
  });
  const history = useInfiniteQuery({
    queryKey: ["field-announcements", "read"],
    queryFn: ({ pageParam }) => fieldApi.announcements("read", pageParam ?? undefined),
    initialPageParam: null as number | null,
    getNextPageParam: (last) => last.length === PAGE_SIZE ? last.at(-1)?.id : undefined,
  });
  const reading = useFieldAnnouncementRead();

  return {
    isLoading: fresh.isPending || history.isPending,
    freshLoading: fresh.isPending,
    historyLoading: history.isPending,
    freshError: fresh.error?.message ?? "",
    historyError: history.error?.message ?? "",
    error: fresh.error?.message ?? history.error?.message ?? "",
    retry: () => { void fresh.refetch(); void history.refetch(); },
    fresh: (fresh.data?.pages.flat() ?? []).filter((a) => !reading.queuedReadIds.has(a.id)),
    history: (history.data?.pages.flat() ?? []).map((a) =>
      reading.queuedReadIds.has(a.id) ? { ...a, acknowledged: true } : a),
    loadMoreFresh: () => void fresh.fetchNextPage(),
    loadMoreHistory: () => void history.fetchNextPage(),
    moreFresh: fresh.hasNextPage,
    moreHistory: history.hasNextPage,
    loadingFresh: fresh.isFetchingNextPage,
    loadingHistory: history.isFetchingNextPage,
    ...reading,
  };
}
