"use client";
import dynamic from "next/dynamic";
import { memo, useState } from "react";
import { Clock3, MapPin } from "lucide-react";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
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
      leading={item.priority === "urgent" ? <Badge variant="destructive">Urgent</Badge> : undefined}
      meta={<div className="flex flex-wrap items-center gap-x-2 gap-y-1">
        <Badge variant="outline" className="h-5">Booth {item.booth_number}</Badge>
        <span className="flex items-center gap-1"><MapPin className="size-3" aria-hidden />{item.village}</span>
        <span className="flex items-center gap-1"><Avatar size="sm" className="size-4"><AvatarFallback className="text-[9px]">{(item.reporter ?? "?").slice(0, 2).toUpperCase()}</AvatarFallback></Avatar>{item.reporter ?? "Unknown reporter"}</span>
      </div>}
      badge={item.priority === "high" ? <Badge className="bg-warning-subtle text-warning-subtle-text">High</Badge>
        : item.status === "dismissed" ? <Badge variant="secondary">Dismissed</Badge> : undefined}
      footer={<span className="flex items-center gap-1"><Clock3 className="size-3.5" aria-hidden />{item.ago}</span>}
      actions={can("resolve_issue") && column !== "resolved" ? <>
        {column === "new" && <Button size="xs" variant="outline" disabled={ack.isPending} onClick={() => ack.mutate()}>Acknowledge</Button>}
        <Button size="xs" variant="outline" onClick={() => setResolving(true)}>Resolve</Button>
      </> : undefined} />
    {resolving && <ResolveDialog onClose={() => setResolving(false)} onResolve={(note) => resolve.mutate(note)} busy={resolve.isPending} />}
  </>;
});

const COLUMNS: ColumnConfig<BoardIssue>[] = [
  { key: "new", title: "New", tone: "warning", emptyTitle: "No new issues", fetchPage: (cursor) => issuePage("new", cursor), renderItem: (item) => <IssueCard item={item} column="new" /> },
  { key: "acknowledged", title: "Acknowledged", tone: "info", emptyTitle: "Nothing being handled", fetchPage: (cursor) => issuePage("acknowledged", cursor), renderItem: (item) => <IssueCard item={item} column="acknowledged" /> },
  { key: "resolved", title: "Resolved", tone: "success", emptyTitle: "No resolved issues yet", fetchPage: (cursor) => issuePage("resolved", cursor), renderItem: (item) => <IssueCard item={item} column="resolved" /> },
];

export function IssuesBoard() {
  return <KanbanBoard tab="issues" columns={COLUMNS} />;
}
