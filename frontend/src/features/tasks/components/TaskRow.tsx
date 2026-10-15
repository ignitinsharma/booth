import Link from "next/link";
import { ChevronRight } from "lucide-react";
import { cn } from "@/lib/utils";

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
  status: { label: string; color: string };
  priority: { label: string; className: string } | null;
};

export function TaskRow({ id, title, booth, assignee, due, overdue, status, priority }: Props) {
  return (
    <li>
      <Link
        href={`/tasks/${id}`}
        className={cn(
          "group flex flex-col gap-2 rounded-item px-3 py-3 transition-colors hover:bg-surface-soft focus-visible:outline-2 focus-visible:outline-dark",
          TASK_COLUMNS
        )}
      >
        <span className="flex min-w-0 items-center gap-3">
          <span className="size-2 shrink-0 rounded-pill" style={{ background: status.color }} aria-hidden />
          <span className="truncate text-sm font-semibold text-ink">
            <span className="font-normal tabular-nums text-ink-subtle">#{id}</span> {title}
          </span>
        </span>

        <span className="flex flex-wrap items-center gap-x-4 gap-y-1 pl-5 text-xs text-ink-muted md:contents">
          <span>
            <span className="rounded-pill bg-surface-soft px-2 py-0.5 text-xs font-medium tabular-nums text-ink">Booth {booth}</span>
          </span>
          <span className={cn("truncate md:text-sm", !assignee && "text-ink-subtle")}>{assignee ?? "Unassigned"}</span>
          <span>
            {priority && <span className={cn("rounded-pill px-2 py-0.5 text-xs font-medium", priority.className)}>{priority.label}</span>}
          </span>
          <span className={cn("tabular-nums", overdue && "text-data-red")}>{due}</span>
          <span className="text-ink-muted md:text-sm">{status.label}</span>
        </span>

        <ChevronRight
          size={16}
          strokeWidth={1.75}
          className="hidden text-ink-subtle opacity-0 transition-opacity group-hover:opacity-100 md:block"
        />
      </Link>
    </li>
  );
}
