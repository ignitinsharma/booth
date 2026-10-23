"use client";
import { useState } from "react";
import { CheckCheck, ChevronDown, ClipboardList, CloudOff, MapPinOff } from "lucide-react";
import { EmptyState } from "@/components/shared/EmptyState";
import { PageContainer } from "@/components/layout/PageContainer";
import { PageHeader } from "@/components/layout/PageHeader";
import { SectionHeader } from "@/components/shared/SectionHeader";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { useSessionFlag } from "@/hooks/useStoredFlag";
import { TASK_BUCKET } from "@/lib/status";
import { cn } from "@/lib/utils";
import { useFieldTasks } from "../hooks/useFieldTasks";
import { useSectionSpy } from "../hooks/useSectionSpy";
import type { FieldBoardBooth } from "../types";
import { TaskCard } from "./TaskCard";

const PILLS = ["overdue", "today", "completed"] as const;
const MORE = 10; // longer sections show this many tasks first

/** My tasks: every task of mine, under one heading per booth I cover. */
export function FieldTasksScreen() {
  const t = useFieldTasks();
  const spy = useSectionSpy(t.booths.map((b) => `booth-${b.number}`));
  const header = <PageHeader title="Tasks" description="Your assigned tasks for the booths you cover." />;

  if (t.error) {
    return (
      <PageContainer>{header}<EmptyState icon={CloudOff} title="Couldn't load your tasks" description={t.error}
                  action={<Button variant="outline" onClick={t.retry}>Try again</Button>} />
      </PageContainer>
    );
  }
  if (t.isLoading) {
    return (
      <PageContainer>
        {header}
        <div aria-busy aria-label="Loading tasks" className="flex flex-col gap-4">
        <Skeleton className="h-7 w-64 rounded-md" />
        <Skeleton className="h-20 rounded-lg" />
        <Skeleton className="h-40 rounded-lg" />
        </div>
      </PageContainer>
    );
  }
  if (!t.hasBooths) {
    return (
      <PageContainer>{header}<EmptyState icon={MapPinOff} title="No booth assigned yet"
                  description="Your leader will add you to a booth. It will appear here automatically." /></PageContainer>
    );
  }

  return (
    <PageContainer>
      {header}

      <div className="flex flex-wrap items-center gap-2">
        {PILLS.map((k) => (
          <span key={k} className="inline-flex items-center gap-1.5 rounded-md border border-border bg-surface px-2.5 py-1 text-xs text-text-subtle">
            <span className="size-2 shrink-0 rounded-full" style={{ background: TASK_BUCKET[k].color }} />
            <span className="font-semibold tabular-nums text-text">{t.counts[k]}</span>
            {TASK_BUCKET[k].label}
          </span>
        ))}
      </div>

      {t.booths.length > 1 && (
        <nav aria-label="Booths"
             className="sticky top-14 z-20 -mx-4 flex gap-1 overflow-x-auto border-b border-border bg-page/95 px-4 py-1.5 backdrop-blur md:-mx-6 md:px-6">
          {t.booths.map((b) => {
            const id = `booth-${b.number}`;
            const here = spy.active === id;
            return (
              <button key={b.id} type="button" onClick={() => spy.jump(id)} aria-current={here ? "location" : undefined}
                      className={cn("shrink-0 rounded-md px-2.5 py-1 text-xs font-medium whitespace-nowrap transition-colors focus-visible:outline-2 focus-visible:outline-focus",
                                    here ? "bg-primary-subtle text-primary-subtle-text" : "text-text-subtle hover:bg-surface-hover hover:text-text")}>
                Booth {b.number}
              </button>
            );
          })}
        </nav>
      )}

      {t.booths.map((b) => <BoothSection key={b.id} booth={b} />)}
    </PageContainer>
  );
}

function BoothSection({ booth }: { booth: FieldBoardBooth }) {
  // completed tasks are visible unless the person collapses them for this tab
  const [hideDone, toggleDone] = useSessionFlag(`boothops:tasks-hidden:${booth.number}`);
  const showDone = !hideDone;
  const [showAll, setShowAll] = useState(false);
  const id = `booth-${booth.number}`;
  const done = booth.tasks.filter((x) => x.bucket === "completed");
  const open = booth.tasks.filter((x) => x.bucket !== "completed");
  const shown = showAll ? open : open.slice(0, MORE);

  return (
    <section id={id} aria-labelledby={`${id}-title`} className="flex scroll-mt-27 flex-col gap-2">
      <SectionHeader id={`${id}-title`} title={`Booth ${booth.number} · ${booth.village}`}
                     action={<span className="shrink-0 text-xs text-text-subtle tabular-nums">{booth.active} active · {booth.completed} completed</span>} />

      <ul className="flex flex-col gap-2">
        {shown.map((x) => (
          <li key={x.id}>
            <TaskCard title={x.title} taskNumber={x.id} due={x.due} bucket={x.bucket} taskId={x.id} />
          </li>
        ))}
      </ul>

      {open.length === 0 && (
        <EmptyState size="compact"
          icon={done.length === 0 ? ClipboardList : CheckCheck}
          title={done.length === 0 ? `No tasks assigned for Booth ${booth.number}` : `All tasks done for Booth ${booth.number}`}
          description="New work will show up here."
        />
      )}

      {!showAll && open.length > MORE && (
        <Button variant="ghost" size="xs" className="self-start" onClick={() => setShowAll(true)}>
          Show {open.length - MORE} more
        </Button>
      )}

      {done.length > 0 && (
        <>
          <Button variant="ghost" size="xs" className="self-start" aria-expanded={showDone} onClick={toggleDone}>
            <ChevronDown className={cn("transition-transform", !showDone && "-rotate-90")} />
            Completed ({done.length})
          </Button>
          {showDone && (
            <ul className="flex flex-col gap-2">
              {done.map((x) => (
                <li key={x.id}>
                  <TaskCard title={x.title} taskNumber={x.id} due={x.due} bucket={x.bucket} taskId={x.id} />
                </li>
              ))}
            </ul>
          )}
        </>
      )}
    </section>
  );
}
