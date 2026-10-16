"use client";
import { useQuery } from "@tanstack/react-query";
import { useLogout } from "@/features/auth";
import { fieldApi } from "../api";

export function useFieldMe() {
  const logout = useLogout();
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
    logout,
  };
}
