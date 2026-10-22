"use client";

import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { createContext, useContext, useEffect, useRef } from "react";

type RouteHistory = { entries: string[]; index: number; popping: boolean };
const ClientNavigation = createContext<React.RefObject<RouteHistory> | null>(null);

/** A hard load starts without an in-app page to return to. */
export function RouteModalNavigation({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const params = useSearchParams();
  const query = params.toString();
  const href = pathname + (query ? `?${query}` : "");
  const history = useRef<RouteHistory>({ entries: [href], index: 0, popping: false });

  useEffect(() => {
    if (window.history.length < 2) return;
    const referrer = document.referrer ? new URL(document.referrer) : null;
    if (!referrer || referrer.origin !== window.location.origin) return;
    const state = history.current;
    const initialHref = state.entries[0];
    if (referrer.pathname === initialHref.split("?")[0]) return;
    if (state.index === 0 && state.entries.length === 1) {
      state.entries = [referrer.pathname + referrer.search, initialHref];
      state.index = 1;
    }
  }, []);

  useEffect(() => {
    const onPop = () => { history.current.popping = true; };
    window.addEventListener("popstate", onPop);
    return () => window.removeEventListener("popstate", onPop);
  }, []);

  useEffect(() => {
    const state = history.current;
    if (state.entries[state.index] !== href) {
      if (state.popping) {
        const before = state.entries.lastIndexOf(href, state.index - 1);
        const after = state.entries.indexOf(href, state.index + 1);
        if (before >= 0) state.index = before;
        else if (after >= 0) state.index = after;
        else { state.entries = [href]; state.index = 0; }
      } else {
        state.entries = [...state.entries.slice(0, state.index + 1), href];
        state.index++;
      }
    }
    state.popping = false;
  }, [href]);

  return <ClientNavigation.Provider value={history}>{children}</ClientNavigation.Provider>;
}

export function useCloseRouteModal(parentHref: string) {
  const router = useRouter();
  const history = useContext(ClientNavigation);

  return () => {
    const state = history?.current;
    const previousPath = state?.entries[state.index - 1]?.split("?")[0];
    if (previousPath && previousPath !== window.location.pathname) router.back();
    else router.push(parentHref);
  };
}
