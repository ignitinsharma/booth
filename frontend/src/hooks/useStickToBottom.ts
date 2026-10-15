"use client";
import { useEffect, useRef } from "react";

/** Keeps a scrollable element pinned to its newest content whenever `key` changes (e.g. a message count). */
export function useStickToBottom<T extends HTMLElement>(key: unknown) {
  const ref = useRef<T>(null);
  useEffect(() => {
    const el = ref.current;
    if (el) el.scrollTop = el.scrollHeight;
  }, [key]);
  return ref;
}
