import { ChevronRight } from "lucide-react";
import { StatusBadge } from "@/components/shared/StatusBadge";
import { TASK_BUCKET, type TaskBucket } from "@/lib/status";
import { cn } from "@/lib/utils";
import { FieldTaskDetailLink } from "./FieldTaskDetailLink";

type Props = {
  title: string;
  /** The task's id as people see it: 4213 → "Task #4213". */
  taskNumber: number;
  /** Already formatted by the API ("Due tomorrow", "No due date"). */
  due: string;
  bucket: TaskBucket;
  /** Leave out to make the card non-clickable (e.g. the "Marked done · Undo" row). */
  taskId?: number;
  /** A button on the right: it sits above the card's link. */
  action?: React.ReactNode;
  className?: string;
};

/** One task in a list: urgency bar, status badge, title and meta. The whole card opens the task. */
export function TaskCard({ title, taskNumber, due, bucket, taskId, action, className }: Props) {
  const done = bucket === "completed";
  return (
    <div
      style={{ borderLeftColor: TASK_BUCKET[bucket].color }}
      className={cn(
        "relative flex items-center gap-3 rounded-lg border border-l-2 border-border bg-surface px-4 py-3",
        taskId && "transition-colors hover:bg-surface-hover",
        className
      )}
    >
      {taskId && (
        <FieldTaskDetailLink id={taskId} ariaLabel={`Open "${title}"`}
          className="absolute inset-0 rounded-lg focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-focus" />
      )}
      <div className="pointer-events-none min-w-0 flex-1">
        <div className="flex flex-wrap items-center gap-2">
          <StatusBadge bucket={bucket} />
          <span className={cn("min-w-0 text-sm font-semibold text-text", done && "text-text-subtle line-through")}>
            {title}
          </span>
        </div>
        <div className="mt-1 text-xs tabular-nums text-text-subtle">Task #{taskNumber}</div>
      </div>
      {/* due and the chevron share one line, so they always line up */}
      <div className="pointer-events-none flex shrink-0 items-center gap-2 text-xs whitespace-nowrap text-text-subtle">
        <span>{due}</span>
        {!action && taskId && <ChevronRight size={16} strokeWidth={1.75} className="text-text-subtlest" />}
      </div>
      {action && <div className="relative z-10 shrink-0">{action}</div>}
    </div>
  );
}
