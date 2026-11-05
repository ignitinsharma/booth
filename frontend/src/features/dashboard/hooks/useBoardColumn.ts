"use client";
import { useCallback } from "react";
import { useInfiniteQuery } from "@tanstack/react-query";
import type { BoardPage } from "../types";

/** One cached infinite query per board column or list. */
export function useBoardColumn<T>(tab: string, column: string, fetchPage: (cursor: string | null) => Promise<BoardPage<T>>) {
  const query = useInfiniteQuery({
    queryKey: ["dashboard-board", tab, column],
    queryFn: ({ pageParam }) => fetchPage(pageParam),
    initialPageParam: null as string | null,
    getNextPageParam: (last) => last.next_cursor,
    staleTime: 60_000,
    refetchOnWindowFocus: true,
  });
  const fetchNextPage = query.fetchNextPage;
  const loadMore = useCallback(() => {
    if (query.hasNextPage && !query.isFetching) void fetchNextPage();
  }, [fetchNextPage, query.hasNextPage, query.isFetching]);
  return {
    items: query.data?.pages.flatMap((page) => page.items) ?? [],
    count: query.data?.pages[0]?.counts?.[column],
    hasNextPage: query.hasNextPage,
    isLoading: query.isPending,
    isFetching: query.isFetching,
    isFetchingNextPage: query.isFetchingNextPage,
    error: query.error?.message ?? "",
    retry: () => void query.refetch(),
    loadMore,
  };
}
