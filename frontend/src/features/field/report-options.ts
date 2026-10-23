import { fieldApi } from "./api";

export function reportOptionsQuery(taskId: number | null) {
  return {
    queryKey: ["field-report-options", taskId] as const,
    queryFn: () => fieldApi.reportOptions(taskId),
    staleTime: 5 * 60_000,
  };
}
