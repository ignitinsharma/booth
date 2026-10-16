"use client";
import { useEffect } from "react";

/** Registers the field app's service worker (production builds only, so it never gets in the way in development). */
export function useServiceWorker() {
  useEffect(() => {
    if (process.env.NODE_ENV !== "production" || !("serviceWorker" in navigator)) return;
    navigator.serviceWorker
      .register("/sw.js")
      .then(() => navigator.serviceWorker.ready)
      .then((reg) => {
        // cache what this page already loaded before the worker was in control, so the next offline open works
        const urls = [location.pathname, ...performance.getEntriesByType("resource").map((r) => r.name)];
        reg.active?.postMessage({ type: "cache-urls", urls });
      })
      .catch(() => {});
  }, []);
}
