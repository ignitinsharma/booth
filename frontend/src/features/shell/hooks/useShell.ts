"use client";
import { useQuery } from "@tanstack/react-query";
import { usePathname } from "next/navigation";
import { useLogout, useMe, ROLE_LABEL } from "@/features/auth";
import { adminNav, BOTTOM_NAV_SIZE, mainNav, type NavItem, type NavLink } from "@/config/nav";
import { useStoredFlag } from "@/hooks/useStoredFlag";
import { shellApi } from "../api";

/** Everything the staff shell renders: the user, nav filtered by permission, badge counts, logout. */
export function useShell() {
  const { me, isLoading, can } = useMe();
  const pathname = usePathname();
  const logout = useLogout();
  const isStaff = !!me && me.role !== "field";
  const [sidebarExpanded, toggleSidebar] = useStoredFlag("boothops:sidebar-expanded");

  const { data: counts } = useQuery({
    queryKey: ["nav-counts"],
    queryFn: shellApi.navCounts,
    enabled: isStaff,
    refetchInterval: 60_000,
  });

  const resolve = (items: NavItem[]): NavLink[] =>
    items
      .filter((item) => !item.permission || can(item.permission))
      .map((item) => ({
        ...item,
        active: item.exact ? pathname === item.href : pathname === item.href || pathname.startsWith(`${item.href}/`),
        count: item.badge ? (counts?.[item.badge] ?? 0) : 0,
      }));

  const main = resolve(mainNav);
  const admin = resolve(adminNav);

  return {
    me,
    isLoading,
    isStaff,
    user: me && {
      name: me.name,
      initials: me.name.split(" ").slice(0, 2).map((part) => part[0]).join("").toUpperCase(),
      roleLabel: ROLE_LABEL[me.role],
      campaign: me.campaign,
    },
    railItems: main,
    railAdminItems: admin,
    bottomItems: main.slice(0, BOTTOM_NAV_SIZE),
    bottomMoreItems: [...main.slice(BOTTOM_NAV_SIZE), ...admin],
    unreadMessages: (counts?.messages ?? 0) > 0,
    openIssues: (counts?.issues ?? 0) > 0,
    sidebarExpanded,
    toggleSidebar,
    logout,
  };
}
