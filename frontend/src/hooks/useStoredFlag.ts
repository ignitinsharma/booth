"use client";
import { useCallback, useSyncExternalStore } from "react";

const listeners = new Set<() => void>();
const memory = new Map<string, boolean>(); // fallback when a store is unavailable

function subscribe(listener: () => void) {
  listeners.add(listener);
  window.addEventListener("storage", listener); // changes from other tabs
  return () => {
    listeners.delete(listener);
    window.removeEventListener("storage", listener);
  };
}

/** Builds a `[value, toggle]` hook over one web store, so localStorage and sessionStorage share the plumbing. */
function makeFlagHook(name: string, store: () => Storage) {
  const at = (key: string) => `${name}:${key}`; // keeps the memory fallback of the two stores apart

  function read(key: string) {
    try {
      return store().getItem(key) === "1";
    } catch {
      return memory.get(at(key)) ?? false; // storage blocked (private mode, etc.)
    }
  }

  return function useFlag(key: string): [boolean, () => void] {
    const value = useSyncExternalStore(subscribe, () => read(key), () => false);
    const toggle = useCallback(() => {
      const next = !read(key);
      memory.set(at(key), next);
      try {
        store().setItem(key, next ? "1" : "0");
      } catch {
        // not saved: works for this session only
      }
      listeners.forEach((listener) => listener());
    }, [key]);
    return [value, toggle];
  };
}

/** A per-browser on/off preference. Starts `false` on the server and first render, so there's no hydration mismatch. */
export const useStoredFlag = makeFlagHook("local", () => localStorage);

/** The same, but forgotten when the tab closes — for "expanded for now" UI state. */
export const useSessionFlag = makeFlagHook("session", () => sessionStorage);
