"use client";
import { useCallback, useSyncExternalStore } from "react";

const listeners = new Set<() => void>();
const memory = new Map<string, boolean>(); // fallback when localStorage is unavailable

function subscribe(listener: () => void) {
  listeners.add(listener);
  window.addEventListener("storage", listener); // changes from other tabs
  return () => {
    listeners.delete(listener);
    window.removeEventListener("storage", listener);
  };
}

function read(key: string) {
  try {
    return localStorage.getItem(key) === "1";
  } catch {
    return memory.get(key) ?? false; // storage blocked (private mode, etc.)
  }
}

/** A per-browser on/off preference. Starts `false` on the server and first render, so there's no hydration mismatch. */
export function useStoredFlag(key: string): [boolean, () => void] {
  const value = useSyncExternalStore(subscribe, () => read(key), () => false);
  const toggle = useCallback(() => {
    const next = !read(key);
    memory.set(key, next);
    try {
      localStorage.setItem(key, next ? "1" : "0");
    } catch {
      // not saved: works for this session only
    }
    listeners.forEach((listener) => listener());
  }, [key]);
  return [value, toggle];
}
