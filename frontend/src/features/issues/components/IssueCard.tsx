import Link from "next/link";
import { Camera, ChevronRight, ClipboardPlus, Link2, Mic } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { cn } from "@/lib/utils";

type Props = {
  id: number;
  booth: number;
  kindLabel: string;
  text: string;
  reportedBy: string | null;
  when: string;
  hasPhoto: boolean;
  hasVoice: boolean;
  blockingTaskId: number | null;
  status: { label: string; color: string };
  priority: { label: string; className: string } | null;
  /** Quick actions (only for active issues and people allowed to act). */
  onAcknowledge?: () => void;
  acknowledging?: boolean;
  createTaskHref?: string;
};

export function IssueCard({
  id, booth, kindLabel, text, reportedBy, when, hasPhoto, hasVoice, blockingTaskId, status, priority,
  onAcknowledge, acknowledging, createTaskHref,
}: Props) {
  return (
    <Card className="gap-3 px-5 transition-shadow hover:shadow-pop">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <Link href={`/issues/${id}`} className="flex min-w-0 items-center gap-2 text-sm font-semibold text-ink hover:underline">
          <span className="size-2 shrink-0 rounded-pill" style={{ background: status.color }} aria-hidden />
          #{id} · Booth {booth} · {kindLabel}
        </Link>
        <div className="flex shrink-0 gap-1.5">
          {priority && <span className={cn("rounded-pill px-2.5 py-0.5 text-xs font-medium", priority.className)}>{priority.label}</span>}
          <span className="rounded-pill bg-surface-soft px-2.5 py-0.5 text-xs font-medium text-ink">{status.label}</span>
        </div>
      </div>

      <p className="line-clamp-3 text-sm whitespace-pre-wrap text-ink">“{text}”</p>

      <p className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-ink-muted">
        <span>
          {reportedBy ?? "Unknown"} · {when}
        </span>
        {hasPhoto && (
          <span className="flex items-center gap-1">
            <Camera size={14} strokeWidth={1.75} /> photo
          </span>
        )}
        {hasVoice && (
          <span className="flex items-center gap-1">
            <Mic size={14} strokeWidth={1.75} /> voice note
          </span>
        )}
        {blockingTaskId && (
          <Link href={`/tasks/${blockingTaskId}`} className="flex items-center gap-1 hover:text-ink hover:underline">
            <Link2 size={14} strokeWidth={1.75} /> blocks task #{blockingTaskId}
          </Link>
        )}
      </p>

      <div className="flex flex-wrap gap-2">
        {onAcknowledge && (
          <Button variant="outline" size="sm" onClick={onAcknowledge} disabled={acknowledging}>
            {acknowledging ? "Acknowledging…" : "Acknowledge"}
          </Button>
        )}
        {createTaskHref && (
          <Button variant="outline" size="sm" nativeButton={false} render={<Link href={createTaskHref} />}>
            <ClipboardPlus /> Create task
          </Button>
        )}
        <Button variant="ghost" size="sm" nativeButton={false} render={<Link href={`/issues/${id}`} />} className="ml-auto">
          Open <ChevronRight />
        </Button>
      </div>
    </Card>
  );
}
