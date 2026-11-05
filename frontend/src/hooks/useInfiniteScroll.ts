"use client";

import { useEffect, useState } from "react";

/** Loads the next page just before the end of a rendered list reaches the viewport. */
export function useInfiniteScroll(enabled: boolean, loadMore: () => void, root?: Element | null, rootMargin = "300px 0px") {
  const [sentinel, setSentinel] = useState<HTMLDivElement | null>(null);

  useEffect(() => {
    if (!enabled || !sentinel) return;
    const observer = new IntersectionObserver(([entry]) => {
      if (entry.isIntersecting) loadMore();
    }, { root: root ?? null, rootMargin });
    observer.observe(sentinel);
    return () => observer.disconnect();
  }, [enabled, loadMore, sentinel, root, rootMargin]);

  return setSentinel;
}
