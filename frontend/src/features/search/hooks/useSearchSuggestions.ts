"use client";
import { useQuery } from "@tanstack/react-query";
import { useDebouncedValue } from "@/hooks/useDebouncedValue";
import { normalizeQuery, searchApi } from "../api";

/**
 * Debounced, cancellable suggestions for the header search. React Query keys
 * results by the normalized query, so an older response can never be shown for
 * a newer keystroke.
 */
export function useSearchSuggestions(q: string) {
  const settled = useDebouncedValue(q, 300);
  const query = normalizeQuery(settled);
  const result = useQuery({
    queryKey: ["search", query],
    queryFn: ({ signal }) => searchApi.run(query, signal),
    enabled: query.length > 0,
  });
  return {
    query,
    data: query.length > 0 ? result.data : undefined,
    isDebouncing: normalizeQuery(q) !== query,
    isFetching: result.isFetching,
    error: result.error,
    retry: result.refetch,
  };
}
