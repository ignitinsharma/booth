"use client";
import Link from "next/link";
import { Check, ClipboardCheck } from "lucide-react";
import { EmptyState } from "@/components/shared/EmptyState";
import { IconButton } from "@/components/ui/icon-button";
import { Lozenge } from "@/components/ui/lozenge";
import { cn } from "@/lib/utils";
import type { useFieldHome } from "../hooks/useFieldHome";

type Task = ReturnType<typeof useFieldHome>["upNext"][number];

/** "Up next": my open tasks across every booth, most urgent first. Check one off right on the card (works offline). */
export function UpNext({ rows, onComplete }: { rows: Task[]; onComplete: (id: number) => void }) {
  return (
    <section aria-labelledby="up-next" className="flex flex-col gap-3">
      <div className="flex items-baseline justify-between gap-2">
        <h2 id="up-next" className="text-base font-semibold text-text">
          Up next
          {rows.length > 0 && <span className="ml-2 text-sm font-normal text-text-subtlest tabular-nums">{rows.length}</span>}
        </h2>
        <Link href="/user/tasks" className="rounded-sm text-sm font-medium text-primary hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus">
          See all my tasks
        </Link>
      </div>

      {rows.length === 0 ? (
        <div className="rounded-lg border border-border bg-surface">
          <EmptyState icon={ClipboardCheck} title="Nothing waiting on you" message="New tasks from your leader show up here." />
        </div>
      ) : (
        <ul className="grid gap-3 sm:grid-cols-2">
          {rows.map((t) => (
            <li key={t.id} className="relative flex min-w-0 flex-col gap-2 rounded-lg border border-border bg-surface p-4 transition-colors hover:border-border-strong">
              {/* whole card opens the task; the check button sits above this link */}
              <Link
                href={`/user/tasks/${t.id}`}
                aria-label={`Open "${t.title}"`}
                className="absolute inset-0 rounded-lg focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-focus"
              />
              <div className="pointer-events-none flex min-h-5 items-center pr-8">
                <Lozenge tone={t.chip.tone === "warning" ? "neutral" : t.chip.tone}>{t.chip.label}</Lozenge>
              </div>
              <div className="pointer-events-none min-w-0">
                <p className="line-clamp-2 text-sm font-medium text-text">{t.title}</p>
                <p className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-text-subtle">
                  <span>{t.booth}</span>
                  <span aria-hidden>·</span>
                  <span className={cn(t.overdue && "font-medium text-danger")}>{t.due}</span>
                </p>
              </div>
              <IconButton
                icon={Check}
                label={`Mark "${t.title}" done`}
                variant="ghost"
                className="absolute top-2.5 right-2.5 z-10"
                onClick={() => onComplete(t.id)}
              />
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
