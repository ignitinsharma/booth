import {
  Bell, CalendarClock, CircleCheck, CirclePause, CirclePlay, CirclePlus, MessageSquareText, PencilLine, RotateCcw, UserRoundCog, type LucideIcon,
} from "lucide-react";
import { MediaImage } from "@/components/shared/MediaImage";
import { cn } from "@/lib/utils";
import type { TaskDetail, TaskEventKind } from "../types";

// colour only where it means something: completion, reopening
const KIND: Record<TaskEventKind, { icon: LucideIcon; label: string; className: string }> = {
  created: { icon: CirclePlus, label: "Created", className: "bg-neutral-subtle text-text-subtle" },
  started: { icon: CirclePlay, label: "Started", className: "bg-info-subtle text-primary" },
  on_hold: { icon: CirclePause, label: "Put on hold", className: "bg-warning-subtle text-warning-subtle-text" },
  resumed: { icon: CirclePlay, label: "Resumed", className: "bg-info-subtle text-primary" },
  progress: { icon: PencilLine, label: "Progress update", className: "bg-info-subtle text-primary" },
  completed: { icon: CircleCheck, label: "Completed", className: "bg-success-subtle text-success" },
  reopened: { icon: RotateCcw, label: "Reopened", className: "bg-warning-subtle text-warning-subtle-text" },
  extended: { icon: CalendarClock, label: "Deadline extended", className: "bg-neutral-subtle text-text-subtle" },
  reassigned: { icon: UserRoundCog, label: "Reassigned", className: "bg-neutral-subtle text-text-subtle" },
  note: { icon: MessageSquareText, label: "Note", className: "bg-neutral-subtle text-text-subtle" },
  nudged: { icon: Bell, label: "Nudged", className: "bg-neutral-subtle text-text-subtle" },
};

/** Vertical timeline of a task's events, oldest first. */
export function TaskHistory({ events }: { events: TaskDetail["events"] }) {
  return (
    <ol className="relative flex flex-col gap-5 before:absolute before:top-2 before:bottom-2 before:left-4 before:w-px before:bg-border">
      {events.map((e) => {
        const k = KIND[e.kind] ?? KIND.note;
        return (
          <li key={e.id} className="relative flex gap-3">
            <span className={cn("z-10 flex size-8 shrink-0 items-center justify-center rounded-md ring-4 ring-card", k.className)}>
              <k.icon size={16} strokeWidth={1.75} />
            </span>
            <div className="min-w-0 flex-1 pt-1 text-sm">
              <p className="text-text">
                <span className="font-semibold">{k.label}</span>
                <span className="text-text-subtle"> · {e.author} · {e.when}</span>
              </p>
              {e.note && <p className="mt-1 whitespace-pre-wrap text-text-subtle">{e.note}</p>}
              {e.photo && (
                <a href={e.photo} target="_blank" rel="noreferrer" className="mt-2 block w-fit">
                  <MediaImage src={e.photo} alt="Photo sent from the field" className="h-40 w-56 max-w-full" />
                </a>
              )}
            </div>
          </li>
        );
      })}
    </ol>
  );
}
