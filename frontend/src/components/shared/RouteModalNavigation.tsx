"use client";

import { usePathname, useRouter } from "next/navigation";
import { createContext, useContext, useEffect, useRef } from "react";

const ClientNavigation = createContext<React.RefObject<boolean> | null>(null);

/** A hard load starts without an in-app page to return to. */
export function RouteModalNavigation({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const previousPath = useRef(pathname);
  const hasClientHistory = useRef(false);

  useEffect(() => {
    if (previousPath.current !== pathname) {
      hasClientHistory.current = true;
      previousPath.current = pathname;
    }
  }, [pathname]);

  return <ClientNavigation.Provider value={hasClientHistory}>{children}</ClientNavigation.Provider>;
}

export function useCloseRouteModal(parentHref: string) {
  const router = useRouter();
  const hasClientHistory = useContext(ClientNavigation);

  return () => {
    if (hasClientHistory?.current) router.back();
    else router.push(parentHref);
  };
}
