import {
  CalendarClock, CircleCheck, CirclePlay, CirclePlus, MessageSquareText, PencilLine, RotateCcw, UserRoundCog, type LucideIcon,
} from "lucide-react";
import { cn } from "@/lib/utils";
import type { TaskDetail, TaskEventKind } from "../types";

// colour only where it means something: completion, reopening
const KIND: Record<TaskEventKind, { icon: LucideIcon; label: string; className: string }> = {
  created: { icon: CirclePlus, label: "Created", className: "bg-surface-soft text-ink-muted" },
  started: { icon: CirclePlay, label: "Started", className: "bg-tint-sky text-data-blue" },
  progress: { icon: PencilLine, label: "Progress update", className: "bg-tint-sky text-data-blue" },
  completed: { icon: CircleCheck, label: "Completed", className: "bg-tint-mint text-data-green" },
  reopened: { icon: RotateCcw, label: "Reopened", className: "bg-tint-peach text-data-orange" },
  extended: { icon: CalendarClock, label: "Deadline extended", className: "bg-surface-soft text-ink-muted" },
  reassigned: { icon: UserRoundCog, label: "Reassigned", className: "bg-surface-soft text-ink-muted" },
  note: { icon: MessageSquareText, label: "Note", className: "bg-surface-soft text-ink-muted" },
};

/** Vertical timeline of a task's events, oldest first. */
export function TaskHistory({ events }: { events: TaskDetail["events"] }) {
  return (
    <ol className="relative flex flex-col gap-5 before:absolute before:top-2 before:bottom-2 before:left-4 before:w-px before:bg-border">
      {events.map((e) => {
        const k = KIND[e.kind] ?? KIND.note;
        return (
          <li key={e.id} className="relative flex gap-3">
            <span className={cn("z-10 flex size-8 shrink-0 items-center justify-center rounded-pill ring-4 ring-card", k.className)}>
              <k.icon size={16} strokeWidth={1.75} />
            </span>
            <div className="min-w-0 flex-1 pt-1 text-sm">
              <p className="text-ink">
                <span className="font-semibold">{k.label}</span>
                <span className="text-ink-muted"> · {e.author} · {e.when}</span>
              </p>
              {e.note && <p className="mt-1 whitespace-pre-wrap text-ink-muted">{e.note}</p>}
              {e.photo && (
                <a href={e.photo} target="_blank" rel="noreferrer" className="mt-2 block w-fit overflow-hidden rounded-item border border-border/60">
                  {/* eslint-disable-next-line @next/next/no-img-element -- user upload served by the API, size unknown */}
                  <img src={e.photo} alt="Photo sent from the field" className="max-h-40 max-w-56 object-cover" />
                </a>
              )}
            </div>
          </li>
        );
      })}
    </ol>
  );
}
