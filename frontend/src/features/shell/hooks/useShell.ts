"use client";
import { useQuery } from "@tanstack/react-query";
import { CircleAlert, ClipboardPlus, Megaphone, PenSquare, UserPlus } from "lucide-react";
import { usePathname, useRouter } from "next/navigation";
import { useEffect } from "react";
import { useLogout } from "@/features/auth/hooks/useLogout";
import { useMe } from "@/features/auth/hooks/useMe";
import { ROLE_LABEL } from "@/features/auth/types";
import { BOTTOM_NAV_SIZE, mainNav, type NavItem, type NavLink } from "@/config/nav";
import { useStoredFlag } from "@/hooks/useStoredFlag";
import { shellApi } from "../api";
import { formatDisplayName } from "@/lib/format-display-name";

/** Everything the staff shell renders: the user, nav filtered by permission, badge counts, logout. */
export function useShell() {
  const { me, isLoading, can } = useMe();
  const pathname = usePathname();
  const router = useRouter();
  const logout = useLogout();
  const isStaff = !!me && me.role !== "field";
  useEffect(() => {
    if (me?.role === "field") router.replace("/user");
  }, [me?.role, router]);
  const [sidebarExpanded, toggleSidebar] = useStoredFlag("boothops:sidebar-expanded");

  const { data: counts } = useQuery({
    queryKey: ["nav-counts"],
    queryFn: shellApi.navCounts,
    enabled: me?.role !== "field",
    refetchInterval: 60_000,
    refetchIntervalInBackground: false,
  });
  const visibleCounts = isStaff ? counts : undefined;

  const resolve = (items: NavItem[]): NavLink[] =>
    items
      .filter((item) => !item.permission || can(item.permission))
      .map((item) => ({
        ...item,
        active: item.exact ? pathname === item.href : pathname === item.href || pathname.startsWith(`${item.href}/`),
        count: item.badge ? (visibleCounts?.[item.badge] ?? 0) : 0,
      }));

  const main = resolve(mainNav);
  return {
    me,
    isLoading,
    isStaff,
    user: me && {
      name: formatDisplayName(me.name),
      initials: formatDisplayName(me.name).split(" ").slice(0, 2).map((part) => part[0]).join("").toUpperCase(),
      roleLabel: ROLE_LABEL[me.role],
      campaign: me.campaign,
    },
    railItems: main,
    // the Topbar "Create" menu: only what this person may do
    createItems: [
      { modal: "createTask" as const, label: "Task", icon: ClipboardPlus, permission: "create_task" as const },
      { modal: "createIssue" as const, label: "Issue", icon: CircleAlert, permission: "report_issue" as const },
      { href: "/messages" as const, label: "Message", icon: PenSquare, permission: "send_message" as const },
      { modal: "newAnnouncement" as const, label: "Announcement", icon: Megaphone, permission: "announce" as const },
      { action: "assign" as const, label: "Assign person to booths", icon: UserPlus, permission: "assign_people" as const },
    ].filter((c) => can(c.permission)),
    bottomItems: main.slice(0, BOTTOM_NAV_SIZE),
    bottomMoreItems: main.slice(BOTTOM_NAV_SIZE),
    unreadMessages: (visibleCounts?.messages ?? 0) > 0,
    openIssues: (visibleCounts?.issues ?? 0) > 0,
    sidebarExpanded,
    toggleSidebar,
    logout,
  };
}
