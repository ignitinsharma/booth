import { tasksApi } from "./api";

export function taskDetailQuery(id: number) {
  return {
    queryKey: ["task", id] as const,
    queryFn: () => tasksApi.get(id),
    staleTime: 5 * 60_000,
  };
}
