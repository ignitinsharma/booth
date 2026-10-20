"use client";
import { useQueryClient } from "@tanstack/react-query";

/**
 * Warm a query the moment the pointer or focus reaches its trigger, so the click — and the modal it opens —
 * finds the data already cached. `touchstart` is included, though there the tap *is* the trigger, so it only
 * saves the gap before the click.
 */
export function usePrefetchOnIntent(queryKey: readonly unknown[], queryFn: () => Promise<unknown>) {
  const queryClient = useQueryClient();
  const warm = () => {
    void queryClient.prefetchQuery({ queryKey, queryFn });
  };
  return { onPointerEnter: warm, onFocus: warm, onTouchStart: warm };
}
