import { BellRing, CircleCheck } from "lucide-react";
import { ConfirmButton } from "@/components/shared/ConfirmButton";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { ProgressBar } from "@/components/ui/progress-bar";
import { cn } from "@/lib/utils";
import { Lozenge, type LozengeTone } from "@/components/ui/lozenge";

type Props = {
  title: string;
  body: string;
  meta: string;
  priority: { label: string; tone: LozengeTone } | null;
  requireAck: boolean;
  percent: number;
  progressText: string;
  allDone: boolean;
  outstanding: number;
  remindLabel: string;
  canRemind: boolean;
  reminding: boolean;
  remindedCount: number | null;
  onRemind: () => void;
  isNew: boolean;
  reading: boolean;
  onRead: () => void;
};

export function AnnouncementCard(p: Props) {
  return (
    <Card className={cn("gap-3 px-5", p.isNew && "border-l-2 border-l-primary")}>
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <h2 className="text-base font-semibold text-text">{p.title}</h2>
          <p className="text-xs text-text-subtle">{p.meta}</p>
        </div>
        <div className="flex shrink-0 items-center gap-2">
          {p.isNew && <Lozenge tone="info">New</Lozenge>}
          {p.priority && <Lozenge tone={p.priority.tone}>{p.priority.label}</Lozenge>}
        </div>
      </div>

      <p className="text-sm whitespace-pre-wrap text-text">{p.body}</p>

      <div className="flex flex-wrap items-center gap-3 border-t border-border/60 pt-3">
        {p.requireAck && (
          <ProgressBar value={p.percent} tone={p.allDone ? "green" : "blue"} aria-label="Acknowledged" className="w-28" />
        )}
        <span className={cn("flex items-center gap-1.5 text-xs tabular-nums", p.allDone ? "text-success" : "text-text-subtle")}>
          {p.allDone && <CircleCheck size={14} strokeWidth={1.75} />}
          {p.progressText}
        </span>
        <span className="ml-auto flex items-center gap-2">
          {p.isNew && <Button variant="outline" size="sm" onClick={p.onRead} disabled={p.reading}>
            {p.reading ? "Saving…" : "Mark as read"}
          </Button>}
          {p.remindedCount !== null && (
            <span className="text-xs text-success">Reminder sent to {p.remindedCount === 1 ? "1 person" : `${p.remindedCount} people`}</span>
          )}
          {p.canRemind && p.outstanding > 0 && (
            <ConfirmButton
              title={`${p.remindLabel}?`}
              description={`Sends a direct message to the ${p.outstanding === 1 ? "person" : `${p.outstanding} people`} who haven't acknowledged “${p.title}”.`}
              confirmLabel="Send reminder"
              onConfirm={p.onRemind}
              disabled={p.reminding}
            >
              <BellRing /> {p.reminding ? "Sending…" : p.remindLabel}
            </ConfirmButton>
          )}
        </span>
      </div>
    </Card>
  );
}
