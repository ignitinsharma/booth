"use client";
import Link from "next/link";
import { memo, useState } from "react";
import { Loader2, Users } from "lucide-react";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { EmptyState } from "@/components/shared/EmptyState";
import { SkeletonLine } from "@/components/skeleton/SkeletonLine";
import { useInfiniteScroll } from "@/hooks/useInfiniteScroll";
import { api } from "@/lib/api";
import { useBoardColumn } from "../../../hooks/useBoardColumn";
import type { BoardPage, BoardPerson } from "../../../types";
import { BOARD_BADGE_CLASS } from "../BoardCard";

const fetchPeople = (cursor: string | null) => api.get<BoardPage<BoardPerson>>(
  `/dashboard/board/people?sort=attention&page=${cursor ?? "1"}&limit=20`);

const PersonRow = memo(function PersonRow({ item }: { item: BoardPerson }) {
  const status = item.status === "silent"
    ? item.silent_days === null ? "Never checked in" : `Silent ${item.silent_days} days`
    : "On track";
  return <tr className="h-10 hover:bg-surface-hover">
    <td className="px-3 py-2">
      <Link href={`/people/${item.id}`} className="flex items-center gap-2 rounded-sm font-medium text-text focus-visible:outline-2 focus-visible:outline-focus">
        <Avatar size="sm"><AvatarFallback>{item.name.slice(0, 2).toUpperCase()}</AvatarFallback></Avatar>
        <span className="min-w-0 truncate hover:underline">{item.name}</span>
        {item.is_lead && <Badge variant="secondary" className={`${BOARD_BADGE_CLASS} rounded-full`}>Lead</Badge>}
      </Link>
    </td>
    <td className="px-3 py-2 text-text-subtle">{item.booths.length ? item.booths.map((n) => `Booth ${n}`).join(", ") : "No booth"}</td>
    <td className="px-3 py-2"><div className="flex gap-1" role="group" aria-label={`${item.checkin_days.filter(Boolean).length} check-ins in the last 7 days; oldest to newest`}>
      {item.checkin_days.map((checked, i) => <span key={i} role="img" title={`${6 - i} days ago: ${checked ? "checked in" : "no check-in"}`} aria-label={`${6 - i} days ago: ${checked ? "checked in" : "no check-in"}`}
        className={`size-2.5 rounded-full ${checked ? "bg-success" : "bg-neutral-subtle"}`} />)}
    </div></td>
    <td className="px-3 py-2 tabular-nums text-text-subtle">{item.tasks_done} of {item.tasks_total}</td>
    <td className="px-3 py-2"><Badge className={item.status === "silent" ? `${BOARD_BADGE_CLASS} rounded-full bg-danger-subtle text-danger-subtle-text` : `${BOARD_BADGE_CLASS} rounded-full bg-success-subtle text-success-subtle-text`}>{status}</Badge></td>
  </tr>;
});

export function PeopleBoard() {
  const [root, setRoot] = useState<HTMLDivElement | null>(null);
  const q = useBoardColumn("people", "all", fetchPeople);
  const sentinel = useInfiniteScroll(!!q.hasNextPage && !q.isFetching && !q.error, q.loadMore, root, "200px 0px");
  return <div className="space-y-3">
    <div className="flex items-center justify-between gap-3">
      <span className="text-xs text-text-subtle">Needs attention first{q.count !== undefined && ` · ${q.count} workers`}</span>
    </div>
    <div ref={setRoot} className="board-column-scroll h-[520px] overflow-auto overscroll-contain rounded-2xl bg-page">
      <table className="w-full min-w-[650px] border-collapse text-left text-sm">
        <thead className="sticky top-0 z-10 bg-page text-xs font-semibold text-text-subtle">
          <tr className="h-10"><th scope="col" className="px-3 py-2">Worker</th><th scope="col" className="px-3 py-2">Booths</th><th scope="col" className="px-3 py-2">7-day check-ins</th><th scope="col" className="px-3 py-2">Tasks done</th><th scope="col" className="px-3 py-2">Status</th></tr>
        </thead>
        <tbody>{q.items.map((item) => <PersonRow key={item.id} item={item} />)}</tbody>
      </table>
      {q.isLoading && <div className="space-y-4 p-3" aria-label="Loading people">{Array.from({ length: 5 }, (_, i) => <SkeletonLine key={i} className="h-10 w-full" />)}</div>}
      {q.error && <div className="flex flex-col items-start gap-2 p-4"><p className="text-sm text-danger">{q.error}</p><Button size="sm" variant="outline" onClick={q.retry}>Retry</Button></div>}
      {!q.isLoading && !q.error && q.items.length === 0 && <EmptyState icon={Users} title="No workers" size="compact" variant="inline" />}
      {q.hasNextPage && !q.error && <div ref={sentinel} className="h-4" aria-hidden />}
      {q.isFetchingNextPage && <div className="flex justify-center py-2" role="status"><Loader2 className="size-4 animate-spin text-text-subtle" /><span className="sr-only">Loading more</span></div>}
    </div>
  </div>;
}
