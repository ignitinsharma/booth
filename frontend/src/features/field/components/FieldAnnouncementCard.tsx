import { CircleCheck, Loader2 } from "lucide-react";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Lozenge } from "@/components/ui/lozenge";
import { ANNOUNCE_PRIORITY } from "@/lib/status";
import { cn } from "@/lib/utils";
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
    <Card className={cn("gap-3 px-5", a.is_new && "border-l-2 border-l-primary")}>
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <h2 className="text-base font-semibold text-text">{a.title}</h2>
          <p className="text-xs text-text-subtle">
            {a.when}{a.created_by && ` · ${a.created_by}`}
          </p>
        </div>
        <div className="flex shrink-0 items-center gap-2">
          {a.is_new && <Lozenge tone="info">New</Lozenge>}
          {priority && <Lozenge tone={priority.tone}>{priority.label}</Lozenge>}
        </div>
      </div>
      <p className="text-sm whitespace-pre-wrap text-text">{a.body}</p>
      <div className="flex min-h-8 items-center justify-end border-t border-border/60 pt-3">
        {needsAction ? (
          <Button variant="outline" size="sm" onClick={() => onRead(a)} disabled={reading}>
            {reading && <Loader2 className="animate-spin" />}
            {a.require_ack ? "I have read this" : "Mark as read"}
          </Button>
        ) : a.require_ack ? (
          <span className="flex items-center gap-1.5 text-xs text-success">
            <CircleCheck size={14} strokeWidth={1.75} aria-hidden /> Acknowledged
          </span>
        ) : (
          <span className="text-xs text-text-subtle">Read</span>
        )}
      </div>
    </Card>
  );
}
