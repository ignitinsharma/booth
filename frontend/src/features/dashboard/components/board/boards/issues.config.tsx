"use client";
import dynamic from "next/dynamic";
import Link from "next/link";
import { memo, useState } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { Button } from "@/components/ui/button";
import { toastManager } from "@/components/ui/ToastProvider";
import { useMe } from "@/features/auth/hooks/useMe";
import { issuesApi } from "@/features/issues/api";
import { api } from "@/lib/api";
import type { BoardIssue, BoardPage } from "../../../types";
import { BoardCard } from "../BoardCard";
import { KanbanBoard } from "../KanbanBoard";
import type { ColumnConfig } from "../KanbanColumn";

const ResolveDialog = dynamic(() => import("./ResolveDialog").then((m) => m.ResolveDialog));
const issuePage = (column: string, cursor: string | null) => api.get<BoardPage<BoardIssue>>(
  `/dashboard/board/issues?column=${column}&limit=15${cursor ? `&cursor=${encodeURIComponent(cursor)}` : ""}`);

const IssueCard = memo(function IssueCard({ item, column }: { item: BoardIssue; column: "new" | "acknowledged" | "resolved" }) {
  const queryClient = useQueryClient();
  const { can } = useMe();
  const [resolving, setResolving] = useState(false);
  const refresh = () => {
    void queryClient.invalidateQueries({ queryKey: ["dashboard-board", "issues"] });
    void queryClient.invalidateQueries({ queryKey: ["dashboard"] });
  };
  const ack = useMutation({
    mutationFn: () => issuesApi.acknowledge(item.id),
    onSuccess: refresh,
    onError: (error: Error) => toastManager.add({ title: "Couldn't acknowledge issue", description: error.message, type: "error" }),
  });
  const resolve = useMutation({
    mutationFn: (note: string) => issuesApi.resolve(item.id, note),
    onSuccess: () => { setResolving(false); refresh(); },
    onError: (error: Error) => toastManager.add({ title: "Couldn't resolve issue", description: error.message, type: "error" }),
  });
  return <>
    <BoardCard title={item.text} href={`/issues/${item.id}`}
      meta={`Booth ${item.booth_number}, ${item.village} · From ${item.reporter ?? "unknown"}, ${item.ago}`}
      badge={item.priority === "urgent" ? <span className="shrink-0 rounded-full bg-danger-subtle px-2 py-0.5 text-xs font-medium text-danger-subtle-text">Urgent</span>
        : item.status === "dismissed" ? <span className="shrink-0 rounded-full bg-neutral-subtle px-2 py-0.5 text-xs font-medium text-neutral-subtle-text">Dismissed</span> : undefined}
      actions={can("resolve_issue") && column !== "resolved" ? <>
        {column === "new" && <Button size="xs" variant="outline" disabled={ack.isPending} onClick={() => ack.mutate()}>Acknowledge</Button>}
        <Button size="xs" variant="outline" onClick={() => setResolving(true)}>Resolve</Button>
      </> : undefined} />
    {resolving && <ResolveDialog onClose={() => setResolving(false)} onResolve={(note) => resolve.mutate(note)} busy={resolve.isPending} />}
  </>;
});

const COLUMNS: ColumnConfig<BoardIssue>[] = [
  { key: "new", title: "New", fetchPage: (cursor) => issuePage("new", cursor), renderItem: (item) => <IssueCard item={item} column="new" /> },
  { key: "acknowledged", title: "Acknowledged", fetchPage: (cursor) => issuePage("acknowledged", cursor), renderItem: (item) => <IssueCard item={item} column="acknowledged" /> },
  { key: "resolved", title: "Resolved", fetchPage: (cursor) => issuePage("resolved", cursor), renderItem: (item) => <IssueCard item={item} column="resolved" /> },
];

export function IssuesBoard() {
  return <div className="space-y-3">
    <Link href="/issues" className="text-xs font-medium text-primary hover:underline">View all issues</Link>
    <KanbanBoard tab="issues" columns={COLUMNS} />
  </div>;
}
