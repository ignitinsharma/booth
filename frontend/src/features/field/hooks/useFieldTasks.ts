"use client";
import { useQuery } from "@tanstack/react-query";
import { fieldApi } from "../api";

/** My tasks page: every task of mine, grouped under each booth I cover (GET /m/task-board). */
export function useFieldTasks() {
  // key kept as "field-tasks": the task page, the offline queue and the booth switch all refresh it
  const { data, isPending, error, refetch } = useQuery({ queryKey: ["field-tasks"], queryFn: fieldApi.taskBoard });
  const booths = data?.booths ?? [];
  return {
    isLoading: isPending,
    error: error?.message ?? "",
    retry: () => refetch(),
    booths,
    counts: data?.counts ?? { overdue: 0, today: 0, on_hold: 0, completed: 0 },
    hasBooths: booths.length > 0,
  };
}
