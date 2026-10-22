import { tasksApi } from "./api";
import type { ModalProps } from "@/lib/modal-store";

export type TaskContext = ModalProps["createTask"];

export function taskOptionsQuery(context: TaskContext = {}) {
  const params = new URLSearchParams();
  if (context.boothId) params.set("booth", String(context.boothId));
  if (context.personId) params.set("person", String(context.personId));
  if (context.issueId) params.set("issue", String(context.issueId));
  const query = params.size ? `?${params}` : "";
  return {
    queryKey: ["task-options", query] as const,
    queryFn: () => tasksApi.newOptions(query),
    staleTime: 5 * 60_000,
    refetchOnWindowFocus: false,
  };
}
