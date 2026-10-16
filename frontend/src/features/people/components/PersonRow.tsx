import Link from "next/link";
import { ChevronRight } from "lucide-react";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { cn } from "@/lib/utils";
import { Lozenge } from "@/components/ui/lozenge";

/** Shared column layout for the header and rows (md and up). */
export const PEOPLE_COLUMNS = "md:grid md:grid-cols-[minmax(0,2fr)_minmax(0,1.2fr)_minmax(0,1.4fr)_minmax(0,1fr)_minmax(0,1fr)_1rem] md:items-center md:gap-4";

type Props = {
  id: number;
  name: string;
  initials: string;
  phone: string;
  isActive: boolean;
  booths: number[];
  tasksDone: number;
  tasksTotal: number;
  taskPercent: number;
  lastSeen: string;
};

export function PersonRow({ id, name, initials, phone, isActive, booths, tasksDone, tasksTotal, taskPercent, lastSeen }: Props) {
  return (
    <li>
      <Link
        href={`/people/${id}`}
        className={cn(
          "group flex flex-col gap-2 rounded-md px-3 py-3 transition-colors hover:bg-surface-hover focus-visible:outline-2 focus-visible:outline-focus",
          PEOPLE_COLUMNS,
          !isActive && "opacity-60"
        )}
      >
        <span className="flex min-w-0 items-center gap-3">
          <Avatar size="sm">
            <AvatarFallback className="text-xs font-medium text-text">{initials}</AvatarFallback>
          </Avatar>
          <span className="truncate text-sm font-semibold text-text">{name}</span>
          {!isActive && <Lozenge>Inactive</Lozenge>}
        </span>

        <span className="flex flex-wrap items-center gap-x-4 gap-y-1 pl-9 text-xs text-text-subtle md:contents">
          <span className="tabular-nums md:text-sm">{phone}</span>

          <span className="flex flex-wrap gap-1">
            {booths.length ? (
              booths.map((n) => (
                <span key={n} className="rounded-sm bg-neutral-subtle px-1.5 py-0.5 text-xs font-medium tabular-nums text-text">
                  {n}
                </span>
              ))
            ) : (
              <span className="text-danger">No booth</span>
            )}
          </span>

          <span className="flex items-center gap-2 tabular-nums" title={`${tasksDone} of ${tasksTotal} tasks done`}>
            <span className="h-1 w-10 overflow-hidden rounded-full bg-track" aria-hidden>
              <span className="block h-full rounded-md bg-primary" style={{ width: `${taskPercent}%` }} />
            </span>
            {tasksDone}/{tasksTotal}
          </span>

          <span>{lastSeen}</span>
        </span>

        <ChevronRight
          size={16}
          strokeWidth={1.75}
          className="hidden text-text-subtlest opacity-0 transition-opacity group-hover:opacity-100 md:block"
        />
      </Link>
    </li>
  );
}
