"use client";
import { ChevronRight, Loader2 } from "lucide-react";
import { ProgressBar } from "@/components/ui/progress-bar";
import { cn } from "@/lib/utils";
import type { useFieldHome } from "../hooks/useFieldHome";

type Booth = ReturnType<typeof useFieldHome>["booths"][number];

/** One booth on Home: my task progress here + its open issues. Tapping makes it the current booth and opens its tasks. */
export function BoothCard({ b, onOpen, busy }: { b: Booth; onOpen: (id: number) => void; busy: boolean }) {
  return (
    <button
      type="button"
      onClick={() => onOpen(b.id)}
      disabled={busy}
      aria-label={`Open ${b.title}`}
      className={cn(
        "group flex w-full flex-col gap-3 rounded-lg border border-border bg-card px-4 py-3.5 text-left shadow-card transition-colors",
        "hover:border-primary/40 hover:bg-surface-hover focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-focus disabled:opacity-60"
      )}
    >
      <div className="flex items-center gap-2">
        <span className="min-w-0 flex-1">
          <span className="block text-sm font-semibold text-text">{b.title}</span>
          <span className="block truncate text-xs text-text-subtle">{b.village}</span>
        </span>
        {busy ? <Loader2 size={18} strokeWidth={1.75} className="animate-spin text-text-subtlest" /> : (
          <ChevronRight size={18} strokeWidth={1.75} className="text-text-subtlest transition-transform group-hover:translate-x-0.5" />
        )}
      </div>

      <div className="flex flex-col gap-1.5">
        <div className="flex justify-between text-xs">
          <span className="text-text">{b.progressLabel}</span>
          <span className="tabular-nums text-text-subtle">{b.percent}%</span>
        </div>
        <ProgressBar value={b.percent} tone={b.tone} aria-label={`${b.title} task progress`} />
      </div>

      <dl className="flex gap-5">
        <div>
          <dd className="text-base font-semibold tabular-nums text-text">{b.pending}</dd>
          <dt className="text-xs text-text-subtle">Tasks pending</dt>
        </div>
        <div>
          <dd className={cn("text-base font-semibold tabular-nums", b.openIssues > 0 ? "text-danger" : "text-text")}>{b.openIssues}</dd>
          <dt className="text-xs text-text-subtle">Open issues</dt>
        </div>
      </dl>
    </button>
  );
}
