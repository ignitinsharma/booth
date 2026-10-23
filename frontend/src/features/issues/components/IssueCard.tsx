import Link from "next/link";
import { Camera, ChevronRight, ClipboardPlus, Link2, Mic } from "lucide-react";
import { Button } from "@/components/ui/button";
import { ButtonLink } from "@/components/ui/button-link";
import { CreateTaskButton } from "@/features/tasks/components/CreateTaskButton";
import { TaskDetailLink } from "@/features/tasks/components/TaskDetailLink";
import { Card } from "@/components/ui/card";
import { Lozenge, type LozengeTone } from "@/components/ui/lozenge";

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
  status: { label: string; color: string; tone: LozengeTone };
  priority: { label: string; tone: LozengeTone } | null;
  /** Quick actions (only for active issues and people allowed to act). */
  onAcknowledge?: () => void;
  acknowledging?: boolean;
  createTaskIssueId?: number;
};

export function IssueCard({
  id, booth, kindLabel, text, reportedBy, when, hasPhoto, hasVoice, blockingTaskId, status, priority,
  onAcknowledge, acknowledging, createTaskIssueId,
}: Props) {
  return (
    <Card className="gap-3 px-5 transition-shadow">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <Link href={`/issues/${id}`} className="flex min-w-0 items-center gap-2 text-sm font-semibold text-text hover:underline">
          <span className="size-2 shrink-0 rounded-full" style={{ background: status.color }} aria-hidden />
          #{id} · Booth {booth} · {kindLabel}
        </Link>
        <div className="flex shrink-0 gap-1.5">
          {priority && <Lozenge tone={priority.tone}>{priority.label}</Lozenge>}
          <Lozenge tone={status.tone}>{status.label}</Lozenge>
        </div>
      </div>

      <p className="line-clamp-3 text-sm whitespace-pre-wrap text-text">“{text}”</p>

      <p className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-text-subtle">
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
          <TaskDetailLink id={blockingTaskId} className="flex items-center gap-1 hover:text-text hover:underline">
            <Link2 size={14} strokeWidth={1.75} /> blocks task #{blockingTaskId}
          </TaskDetailLink>
        )}
      </p>

      <div className="flex flex-wrap gap-2">
        {onAcknowledge && (
          <Button variant="outline" size="sm" onClick={onAcknowledge} disabled={acknowledging}>
            {acknowledging ? "Acknowledging…" : "Acknowledge"}
          </Button>
        )}
        {createTaskIssueId && (
          <CreateTaskButton variant="outline" size="sm" context={{ issueId: createTaskIssueId }}>
            <ClipboardPlus /> Create task
          </CreateTaskButton>
        )}
        <ButtonLink variant="ghost" size="sm" href={`/issues/${id}`} className="ml-auto">
          Open <ChevronRight />
        </ButtonLink>
      </div>
    </Card>
  );
}
