import { fieldApi } from "./api";

export function fieldTaskDetailQuery(id: number) {
  return {
    queryKey: ["field-task", id] as const,
    queryFn: () => fieldApi.task(id),
    staleTime: 5 * 60_000,
  };
}
