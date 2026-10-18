"use client";
import { useQuery } from "@tanstack/react-query";
import { usePathname, useRouter } from "next/navigation";
import { useEffect } from "react";
import { House, ListChecks, MessageCircle, UserRound } from "lucide-react";
import { useMe } from "@/features/auth";
import { fieldApi } from "../api";

const TABS = [
  { href: "/user", label: "Home", icon: House, exact: true },
  { href: "/user/tasks", label: "Tasks", icon: ListChecks },
  { href: "/user/messages", label: "Messages", icon: MessageCircle, badge: true },
  { href: "/user/me", label: "Me", icon: UserRound, also: ["/user/password"] },
];

/** The field app frame: who is signed in, the tab bar and its unread badge. Staff are sent to their dashboard. */
export function useFieldShell() {
  const { me } = useMe();
  const router = useRouter();
  const pathname = usePathname();
  const isField = me?.role === "field";
  const { data } = useQuery({ queryKey: ["field-badges"], queryFn: fieldApi.badges, enabled: isField, refetchInterval: 60_000 });

  useEffect(() => {
    if (me && !isField) router.replace("/dashboard");
  }, [me, isField, router]);

  const booths = [...(me?.booths ?? [])].sort((a, b) => a - b);
  return {
    // the offline page must show even when the profile can't be loaded
    ready: isField || pathname === "/user/offline",
    covers: booths.length === 0 ? "" : booths.length === 1 ? `Booth ${booths[0]}` : `Booths ${booths.slice(0, -1).join(", ")} & ${booths.at(-1)}`,
    tabs: TABS.map((t) => ({
      ...t,
      active: t.exact ? pathname === t.href : pathname === t.href || pathname.startsWith(`${t.href}/`) || !!t.also?.includes(pathname),
      count: t.badge ? (data?.unread ?? 0) : 0,
    })),
  };
}
