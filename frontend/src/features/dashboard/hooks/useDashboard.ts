"use client";
import { useQuery } from "@tanstack/react-query";
import { useQueryClient, type InfiniteData } from "@tanstack/react-query";
import { useMe } from "@/features/auth/hooks/useMe";
import { dashboardApi } from "../api";
import type { BoardPage, BoardTask, TaskBoardColumn } from "../types";

const taskColumns: TaskBoardColumn[] = ["todo", "in_progress", "on_hold", "done"];

export function useDashboard() {
  const { me, can } = useMe();
  const queryClient = useQueryClient();
  const { data, isPending, error, refetch } = useQuery({
    queryKey: ["dashboard"],
    queryFn: dashboardApi.get,
    refetchInterval: 30_000,
    refetchIntervalInBackground: false,
  });
  const columnsCached = taskColumns.every((column) =>
    queryClient.getQueryData(["dashboard-board", "tasks", column]) !== undefined);
  const taskBoard = useQuery({
    queryKey: ["dashboard-board", "tasks", "all"],
    queryFn: async () => {
      const board = await dashboardApi.taskBoard();
      for (const column of taskColumns) {
        const key = ["dashboard-board", "tasks", column];
        if (queryClient.getQueryData(key) !== undefined) continue;
        const page: BoardPage<BoardTask> = { ...board.columns[column], counts: board.counts };
        queryClient.setQueryData<InfiniteData<BoardPage<BoardTask>, string | null>>(key, {
          pages: [page], pageParams: [null],
        });
      }
      return board;
    },
    enabled: !columnsCached,
    staleTime: 60_000,
    refetchOnWindowFocus: false,
  });
  const taskBoardReady = columnsCached || taskBoard.isSuccess || taskBoard.isError;
  const ready = data && me;
  return {
    isLoading: isPending || !me,
    error: error?.message ?? "",
    retry: () => refetch(),
    title: ready ? `${data.greeting}, ${me.name.split(" ")[0]}` : "",
    subtitle: ready ? `${me.campaign} · ${data.date}` : "",
    canAssignTask: can("create_task"),
    canAssignPeople: can("assign_people"),
    summaryEnabled: me?.summary_enabled === true,
    taskBoardReady,

    overview: data
      ? [
          { label: "Booths", value: data.booths, href: "/booths" },
          { label: "People", value: data.people, href: "/people" },
          { label: "Activities today", value: data.activities_today },
          { label: "Open issues", value: data.issues.open, href: "/issues?status=open" },
        ]
      : [],

    boothMap: data && { booths: data.booth_map, counts: data.health },
  };
}
