import { ChevronRight } from "lucide-react";
import { cn } from "@/lib/utils";
import { Lozenge, type LozengeTone } from "@/components/ui/lozenge";
import { TaskDetailLink } from "./TaskDetailLink";

/** Shared column layout for the header and rows (md and up). */
export const TASK_COLUMNS =
  "md:grid md:grid-cols-[minmax(0,2.6fr)_minmax(0,0.7fr)_minmax(0,1.3fr)_minmax(0,0.7fr)_minmax(0,1.2fr)_minmax(0,0.9fr)_1rem] md:items-center md:gap-4";

type Props = {
  id: number;
  title: string;
  booth: number;
  assignee: string | null;
  due: string;
  overdue: boolean;
  status: { label: string; color: string; tone: LozengeTone };
  priority: { label: string; tone: LozengeTone } | null;
};

export function TaskRow({ id, title, booth, assignee, due, overdue, status, priority }: Props) {
  return (
    <li>
      <TaskDetailLink
        id={id}
        className={cn(
          "group flex w-full flex-col gap-2 rounded-md px-3 py-3 text-left transition-colors hover:bg-surface-hover focus-visible:outline-2 focus-visible:outline-focus",
          TASK_COLUMNS
        )}
      >
        <span className="flex min-w-0 items-center gap-3">
          <span className="size-2 shrink-0 rounded-full" style={{ background: status.color }} aria-hidden />
          <span className="truncate text-sm font-semibold text-text">
            <span className="font-normal tabular-nums text-text-subtlest">#{id}</span> {title}
          </span>
        </span>

        <span className="flex flex-wrap items-center gap-x-4 gap-y-1 pl-5 text-xs text-text-subtle md:contents">
          <span>
            <span className="rounded-sm bg-neutral-subtle px-1.5 py-0.5 text-xs font-medium tabular-nums text-text-subtle">Booth {booth}</span>
          </span>
          <span className={cn("truncate md:text-sm", !assignee && "text-text-subtlest")}>{assignee ?? "Unassigned"}</span>
          <span>
            {priority && <Lozenge tone={priority.tone}>{priority.label}</Lozenge>}
          </span>
          <span className={cn("tabular-nums", overdue && "text-danger")}>{due}</span>
          <span>
            <Lozenge tone={status.tone}>{status.label}</Lozenge>
          </span>
        </span>

        <ChevronRight
          size={16}
          strokeWidth={1.75}
          className="hidden text-text-subtlest opacity-0 transition-opacity group-hover:opacity-100 md:block"
        />
      </TaskDetailLink>
    </li>
  );
}
