"use client";
import { useQuery } from "@tanstack/react-query";
import { usePathname, useRouter } from "next/navigation";
import { useEffect } from "react";
import { useLogout, useMe, ROLE_LABEL } from "@/features/auth";
import { fieldNav, type NavLink } from "@/config/nav";
import { useStoredFlag } from "@/hooks/useStoredFlag";
import { fieldApi } from "../api";

/** The field app frame: who is signed in, the nav (sidebar + bottom bar) and its unread badge. Staff are sent to their dashboard. */
export function useFieldShell() {
  const { me } = useMe();
  const router = useRouter();
  const pathname = usePathname();
  const logout = useLogout();
  const isField = me?.role === "field";
  const [sidebarExpanded, toggleSidebar] = useStoredFlag("boothops:sidebar-expanded");
  const { data } = useQuery({ queryKey: ["field-badges"], queryFn: fieldApi.badges, enabled: isField, refetchInterval: 60_000 });

  useEffect(() => {
    if (me && !isField) router.replace("/dashboard");
  }, [me, isField, router]);

  const items: NavLink[] = fieldNav.map((item) => ({
    ...item,
    active: item.exact ? pathname === item.href : pathname === item.href || pathname.startsWith(`${item.href}/`) || !!item.also?.includes(pathname),
    count: item.badge ? (data?.unread ?? 0) : 0,
  }));

  const booths = [...(me?.booths ?? [])].sort((a, b) => a - b);
  const bottom = items.filter((item) => item.bottom);

  return {
    // the offline page must show even when the profile can't be loaded
    ready: isField || pathname === "/user/offline",
    covers: booths.length === 0 ? "" : booths.length === 1 ? `Booth ${booths[0]}` : `Booths ${booths.slice(0, -1).join(", ")} & ${booths.at(-1)}`,
    user: me && {
      name: me.name,
      initials: me.name.split(" ").slice(0, 2).map((part) => part[0]).join("").toUpperCase(),
      roleLabel: ROLE_LABEL[me.role],
      campaign: me.campaign,
    },
    railItems: items,
    bottomItems: bottom,
    bottomMoreItems: items.filter((item) => !item.bottom),
    unreadMessages: (data?.unread ?? 0) > 0,
    sidebarExpanded,
    toggleSidebar,
    logout,
  };
}
