"use client";
import { useQuery } from "@tanstack/react-query";
import { useLogout } from "@/features/auth/hooks/useLogout";
import { fieldApi } from "../api";
import { useOfflineQueue } from "../offline/useOfflineQueue";

const time = (at: number) => new Date(at).toLocaleTimeString([], { hour: "numeric", minute: "2-digit" });

export function useFieldMe() {
  const logout = useLogout();
  const q = useOfflineQueue();
  const { data: m, isPending, error, refetch } = useQuery({ queryKey: ["field-me"], queryFn: fieldApi.me });
  return {
    isLoading: isPending,
    error: error?.message ?? "",
    retry: () => refetch(),
    profile: m && { name: m.name, initials: m.initials, line: [m.covers, m.phone].filter(Boolean).join(" · ") },
    stats: m
      ? [
          { label: "Booths", value: m.booths, tone: "" },
          { label: "Tasks", value: m.tasks_total, tone: "" },
          { label: "Completed", value: m.tasks_done, tone: "text-success" },
          { label: "Issues", value: m.issues, tone: "" },
        ]
      : [],
    today: m?.today ?? [],
    queue: {
      status: q.items.length ? `${q.items.length} waiting` : "Nothing waiting",
      tone: q.items.length ? ("warning" as const) : ("success" as const),
      items: q.items.map((i) => ({ id: i.id, label: i.label, at: `Saved ${time(i.at)}` })),
      refused: q.refused.map((i) => {
        const body = i.body && "json" in i.body ? i.body.json : null;
        const note = i.path === "/m/daily" && typeof body === "object" && body !== null &&
          "summary" in body && typeof body.summary === "string" ? body.summary : null;
        return { id: i.id, label: i.label, reason: i.reason, note };
      }),
      canSend: q.isOnline && q.items.length > 0 && !q.sending,
      sending: q.sending,
      offline: !q.isOnline,
      sendNow: q.sendNow,
      dismissRefused: q.clearRefused,
    },
    logout,
  };
}
