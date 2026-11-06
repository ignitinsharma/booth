import type { ModalProps } from "@/lib/modal-store";
import { issuesApi } from "./api";

export type IssueContext = ModalProps["createIssue"];

export function issueOptionsQuery() {
  return {
    queryKey: ["issue-options"] as const,
    queryFn: issuesApi.newOptions,
    staleTime: 5 * 60_000,
    refetchOnWindowFocus: false,
  };
}
