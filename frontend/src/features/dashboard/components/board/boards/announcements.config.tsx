"use client";
import Link from "next/link";
import { memo } from "react";
import { ProgressBar } from "@/components/ui/progress-bar";
import { api } from "@/lib/api";
import type { BoardAnnouncement, BoardPage } from "../../../types";
import { BoardCard } from "../BoardCard";
import { KanbanColumn, type ColumnConfig } from "../KanbanColumn";

const AnnouncementRow = memo(function AnnouncementRow({ item }: { item: BoardAnnouncement }) {
  return <BoardCard title={item.title} meta={item.body_preview}
    href={`/announcements?id=${item.id}`}
    footer={<div className="flex flex-wrap items-center gap-3">
      <span>To {item.audience}, {item.created_date}. Read by {item.read_pct}%</span>
      <ProgressBar value={item.read_pct} aria-label={`${item.read_count} of ${item.recipient_count} recipients read ${item.title}`} className="w-28" />
    </div>} />;
});

const COLUMN: ColumnConfig<BoardAnnouncement> = {
  key: "announcements", title: "Announcements",
  fetchPage: (cursor) => api.get<BoardPage<BoardAnnouncement>>(
    `/dashboard/board/announcements?limit=15${cursor ? `&cursor=${encodeURIComponent(cursor)}` : ""}`),
  renderItem: (item) => <AnnouncementRow item={item} />,
};

export function AnnouncementsBoard() {
  return <div className="space-y-3">
    <Link href="/announcements" className="text-xs font-medium text-primary hover:underline">View all announcements</Link>
    <KanbanColumn tab="announcements" column={COLUMN} />
  </div>;
}
