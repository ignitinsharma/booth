"use client";
import Link from "next/link";
import { memo, useState } from "react";
import { Loader2, Users } from "lucide-react";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { EmptyState } from "@/components/shared/EmptyState";
import { SkeletonLine } from "@/components/skeleton/SkeletonLine";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";
import { useInfiniteScroll } from "@/hooks/useInfiniteScroll";
import { api } from "@/lib/api";
import { useBoardColumn } from "../../../hooks/useBoardColumn";
import type { BoardPage, BoardPerson } from "../../../types";
import { BOARD_BADGE_CLASS } from "../BoardCard";

const fetchPeople = (cursor: string | null) => api.get<BoardPage<BoardPerson>>(
  `/dashboard/board/people?sort=attention&page=${cursor ?? "1"}&limit=20`);

const PersonRow = memo(function PersonRow({ item }: { item: BoardPerson }) {
  const status = item.status === "silent"
    ? item.silent_days === null ? "No updates yet" : `No update for ${item.silent_days} days`
    : "Updated recently";
  const tone = item.silent_days === null ? "bg-neutral-subtle text-neutral-subtle-text"
    : item.status === "silent" ? "bg-danger-subtle text-danger-subtle-text" : "bg-success-subtle text-success-subtle-text";
  return <tr className="h-11 border-b border-border hover:bg-surface-sunken">
    <td className="px-3 py-1">
      <Link href={`/people/${item.id}`} className="flex items-center gap-2 rounded-sm font-medium text-text focus-visible:outline-2 focus-visible:outline-focus">
        <Avatar size="sm"><AvatarFallback>{item.name.slice(0, 2).toUpperCase()}</AvatarFallback></Avatar>
        <span className="min-w-0 truncate hover:underline">{item.name}</span>
        {item.is_lead && <Badge variant="secondary" className={`${BOARD_BADGE_CLASS} rounded-full`}>Lead</Badge>}
      </Link>
    </td>
    <td className="px-3 py-1 text-text-subtle">{item.booths.length ? item.booths.map((n) => `Booth ${n}`).join(", ") : "No booth"}</td>
    <td className="px-3 py-1"><div className="flex gap-1" role="group" aria-label={`${item.checkin_days.filter(Boolean).length} days with daily updates in the last 7 days; oldest to newest`}>
      {item.checkin_days.map((checked, i) => {
        const date = item.checkin_dates?.[i];
        const day = date ? new Date(`${date}T12:00:00Z`).toLocaleDateString(undefined, { weekday: "short", day: "numeric", month: "short", timeZone: "UTC" }) : `Day ${i + 1}`;
        const label = `${day}: ${checked ? "Update submitted" : "No update submitted"}`;
        return <Tooltip key={date ?? i}><TooltipTrigger render={<span role="img" tabIndex={0} aria-label={label}
          className={`block size-2.5 rounded-full ${checked ? "bg-success" : "border border-border-strong bg-surface"}`} />} />
          <TooltipContent>{label}</TooltipContent></Tooltip>;
      })}
    </div></td>
    <td className="px-3 py-1 tabular-nums text-text-subtle">{item.tasks_done} of {item.tasks_total}</td>
    <td className="px-3 py-1"><Badge className={`${BOARD_BADGE_CLASS} rounded-full ${tone}`}>{status}</Badge></td>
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
    <div ref={setRoot} className="board-column-scroll max-h-[520px] overflow-auto overscroll-contain bg-surface">
      <table className="w-full min-w-[650px] border-collapse text-left text-sm">
        <thead className="sticky top-0 z-10 bg-surface text-xs font-semibold text-text-subtlest">
          <tr className="h-10"><th scope="col" className="px-3 py-2">Worker</th><th scope="col" className="px-3 py-2">Booths</th><th scope="col" className="px-3 py-2">Daily updates · last 7 days</th><th scope="col" className="px-3 py-2">Tasks done</th><th scope="col" className="px-3 py-2">Status</th></tr>
        </thead>
        <tbody>{q.isLoading ? Array.from({ length: 11 }, (_, i) => <tr key={i} className="h-11 border-b border-border">{Array.from({ length: 5 }, (_, j) => <td key={j} className="px-3 py-1"><SkeletonLine className="h-4 w-full" /></td>)}</tr>) : q.items.map((item) => <PersonRow key={item.id} item={item} />)}</tbody>
      </table>
      {q.error && <div className="flex flex-col items-start gap-2 p-4"><p className="text-sm text-danger">{q.error}</p><Button size="sm" variant="outline" onClick={q.retry}>Retry</Button></div>}
      {!q.isLoading && !q.error && q.items.length === 0 && <EmptyState icon={Users} title="No workers" size="compact" variant="inline" />}
      {q.hasNextPage && !q.error && <div ref={sentinel} className="h-4" aria-hidden />}
      {q.isFetchingNextPage && <div className="flex justify-center py-2" role="status"><Loader2 className="size-4 animate-spin text-text-subtle" /><span className="sr-only">Loading more</span></div>}
    </div>
  </div>;
}
