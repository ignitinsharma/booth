"use client";
import { useQuery } from "@tanstack/react-query";
import { taskLook } from "@/lib/status";
import { fieldApi } from "../api";
import { useBoothSwitch } from "./useBoothSwitch";

export function useFieldTasks() {
  const { data, isPending, error, refetch } = useQuery({ queryKey: ["field-tasks"], queryFn: fieldApi.tasks });
  const booth = useBoothSwitch(data?.booths, data?.booth);
  return {
    isLoading: isPending,
    error: error?.message ?? "",
    retry: () => refetch(),
    booth,
    noBooth: !!data && !data.booth,
    boothLabel: data?.booth ? `Booth ${data.booth.number} · ${data.booth.village}` : "",
    tasks: (data?.tasks ?? []).map((t) => ({
      ...t,
      ...taskLook(t),
      done: t.status === "done",
      sub: `Task #${t.id}${t.state === "progress" ? " · in progress" : ""}`,
    })),
  };
}
