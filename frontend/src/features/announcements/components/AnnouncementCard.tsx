import { BellRing, CircleCheck } from "lucide-react";
import { ConfirmButton } from "@/components/shared/ConfirmButton";
import { Card } from "@/components/ui/card";
import { ProgressBar } from "@/components/ui/progress-bar";
import { cn } from "@/lib/utils";

type Props = {
  title: string;
  body: string;
  meta: string;
  priority: { label: string; className: string } | null;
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
};

export function AnnouncementCard(p: Props) {
  return (
    <Card className="gap-3 px-5">
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <h2 className="text-base font-semibold text-ink">{p.title}</h2>
          <p className="text-xs text-ink-muted">{p.meta}</p>
        </div>
        {p.priority && <span className={cn("shrink-0 rounded-pill px-2.5 py-0.5 text-xs font-medium", p.priority.className)}>{p.priority.label}</span>}
      </div>

      <p className="text-sm whitespace-pre-wrap text-ink">{p.body}</p>

      <div className="flex flex-wrap items-center gap-3 border-t border-border/60 pt-3">
        {p.requireAck && (
          <ProgressBar value={p.percent} tone={p.allDone ? "green" : "dark"} aria-label="Acknowledged" className="w-28" />
        )}
        <span className={cn("flex items-center gap-1.5 text-xs tabular-nums", p.allDone ? "text-data-green" : "text-ink-muted")}>
          {p.allDone && <CircleCheck size={14} strokeWidth={1.75} />}
          {p.progressText}
        </span>
        <span className="ml-auto flex items-center gap-2">
          {p.remindedCount !== null && (
            <span className="text-xs text-data-green">Reminder sent to {p.remindedCount === 1 ? "1 person" : `${p.remindedCount} people`}</span>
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
