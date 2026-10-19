"use client";
import Link from "next/link";
import { Check, ClipboardCheck } from "lucide-react";
import { EmptyState } from "@/components/shared/EmptyState";
import { Gadget } from "@/components/shared/Gadget";
import { IconButton } from "@/components/ui/icon-button";
import { Lozenge } from "@/components/ui/lozenge";
import { cn } from "@/lib/utils";
import type { useFieldHome } from "../hooks/useFieldHome";

type Task = ReturnType<typeof useFieldHome>["upNext"][number];

const ROW = "group flex min-h-14 items-center gap-3 px-4 py-2.5 transition-colors hover:bg-surface-hover focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-focus";

/** "Up next": my open tasks across every booth, most urgent first. Check one off right here (works offline). */
export function UpNext({ rows, open, onComplete }: { rows: Task[]; open: number; onComplete: (id: number) => void }) {
  return (
    <Gadget title="Up next" meta={open || undefined} padding="none" footer={{ href: "/user/tasks", label: "See all my tasks" }}>
      {rows.length === 0 ? (
        <div className="border-t border-border">
          <EmptyState icon={ClipboardCheck} title="Nothing waiting on you" message="New tasks from your leader show up here." />
        </div>
      ) : (
        <ul className="divide-y divide-border border-t border-border">
          {rows.map((t) => (
            <li key={t.id} className="flex items-center">
              <Link href={`/user/tasks/${t.id}`} className={cn(ROW, "min-w-0 flex-1")}>
                <span className="w-1 self-stretch rounded-full" style={{ background: t.edge }} aria-hidden />
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-sm font-medium text-text">{t.title}</span>
                  <span className="mt-0.5 flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-text-subtle">
                    <span>{t.booth}</span>
                    <span aria-hidden>·</span>
                    <span className={cn(t.overdue && "font-medium text-danger")}>{t.due}</span>
                    {t.chip && <Lozenge tone={t.chip.tone}>{t.chip.label}</Lozenge>}
                  </span>
                </span>
              </Link>
              <div className="pr-2">
                <IconButton icon={Check} label={`Mark "${t.title}" done`} variant="ghost" onClick={() => onComplete(t.id)} />
              </div>
            </li>
          ))}
        </ul>
      )}
    </Gadget>
  );
}
