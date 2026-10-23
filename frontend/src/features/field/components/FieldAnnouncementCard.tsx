import { Loader2, Megaphone } from "lucide-react";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Lozenge } from "@/components/ui/lozenge";
import { ANNOUNCE_PRIORITY } from "@/lib/status";
import type { FieldAnnouncement } from "../types";

type Props = {
  announcement: FieldAnnouncement;
  onRead: (announcement: FieldAnnouncement) => void;
  reading: boolean;
};

export function FieldAnnouncementCard({ announcement: a, onRead, reading }: Props) {
  const priority = ANNOUNCE_PRIORITY[a.priority];
  const needsAction = a.is_new || (a.require_ack && !a.acknowledged);

  return (
    <Card className="gap-3 border-l-2 border-l-warning px-5">
      <div className="flex flex-wrap items-center gap-2 text-xs text-text-subtle">
        <Megaphone size={14} strokeWidth={1.75} aria-hidden />
        <span>Announcement</span>
        {a.is_new && <Lozenge tone="info">New</Lozenge>}
        {priority && <Lozenge tone={priority.tone}>{priority.label}</Lozenge>}
        <span className="ml-auto">{a.when}</span>
      </div>
      <h2 className="text-sm font-semibold text-text">{a.title}</h2>
      <p className="text-sm whitespace-pre-wrap text-text">{a.body}</p>
      {a.created_by && <p className="text-xs text-text-subtle">From {a.created_by}</p>}
      {needsAction && (
        <Button variant="outline" size="sm" className="self-start" onClick={() => onRead(a)} disabled={reading}>
          {reading && <Loader2 className="animate-spin" />}
          {a.require_ack ? "I have read this" : "Mark as read"}
        </Button>
      )}
      {!needsAction && a.require_ack && <p className="text-xs text-success">Acknowledged</p>}
    </Card>
  );
}
