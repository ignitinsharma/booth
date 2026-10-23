"use client";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { usePathname, useRouter } from "next/navigation";
import { useEffect } from "react";
import { useLogout } from "@/features/auth/hooks/useLogout";
import { useMe } from "@/features/auth/hooks/useMe";
import { ROLE_LABEL } from "@/features/auth/types";
import { messagesApi } from "@/features/messages/api";
import { fieldNav, type NavLink } from "@/config/nav";
import { useStoredFlag } from "@/hooks/useStoredFlag";
import { useOfflineQueue } from "../offline/useOfflineQueue";
import { fieldApi } from "../api";
import { formatDisplayName } from "@/lib/format-display-name";

/** The field app frame: who is signed in, the nav (sidebar + bottom bar) and its unread badge. Staff are sent to their dashboard. */
export function useFieldShell(onMessages?: (el: HTMLElement) => void) {
  const { me } = useMe();
  const router = useRouter();
  const pathname = usePathname();
  const logout = useLogout();
  const queryClient = useQueryClient();
  const isField = me?.role === "field";
  const [sidebarExpanded, toggleSidebar] = useStoredFlag("boothops:sidebar-expanded");
  const { data } = useQuery({ queryKey: ["field-badges"], queryFn: fieldApi.badges, enabled: isField, refetchInterval: 60_000 });
  const queue = useOfflineQueue();
  const queuedNew = queue.items.filter((item) => item.label === "New announcement read").length;

  useEffect(() => {
    if (me && !isField) router.replace("/dashboard");
  }, [me, isField, router]);

  // the Messages panel has no page to load behind it: warm its list once, so opening it is instant
  useEffect(() => {
    if (isField) void queryClient.prefetchQuery({ queryKey: ["message-threads"], queryFn: messagesApi.threads });
  }, [isField, queryClient]);

  const items: NavLink[] = fieldNav.map((item) => ({
    ...item,
    onSelect: item.href === "/user/messages" ? onMessages : undefined,
    active: item.exact ? pathname === item.href : pathname === item.href || pathname.startsWith(`${item.href}/`) || !!item.also?.includes(pathname),
    count: item.badge === "messages" ? (data?.unread ?? 0) : item.badge === "announcements" ? Math.max(0, (data?.announcements ?? 0) - queuedNew) : 0,
  }));

  const bottom = items.filter((item) => item.bottom);
  // the sidebar navigates to /user/messages; only the topbar icon and bottom tab open the popover
  const railItems = items.map((item) => ({ ...item, onSelect: undefined }));

  return {
    user: me && {
      name: formatDisplayName(me.name),
      initials: formatDisplayName(me.name).split(" ").slice(0, 2).map((part) => part[0]).join("").toUpperCase(),
      roleLabel: ROLE_LABEL[me.role],
      campaign: me.campaign,
    },
    railItems,
    bottomItems: bottom,
    bottomMoreItems: items.filter((item) => !item.bottom),
    unreadMessages: (data?.unread ?? 0) > 0,
    unreadCount: data?.unread ?? 0,
    sidebarExpanded,
    toggleSidebar,
    logout,
  };
}
