"use client";
import { useState } from "react";
import Link from "next/link";
import { AnimatePresence, motion } from "motion/react";
import { CloudOff, Flag, Loader2, MapPinOff, Megaphone, PenLine } from "lucide-react";
import { EmptyCard } from "@/components/shared/EmptyCard";
import { EmptyState } from "@/components/shared/EmptyState";
import { SectionHeader } from "@/components/shared/SectionHeader";
import { StatTile } from "@/components/shared/StatTile";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Lozenge } from "@/components/ui/lozenge";
import { ProgressBar } from "@/components/ui/progress-bar";
import { Skeleton } from "@/components/ui/skeleton";
import { fadeUp, stagger } from "@/lib/motion";
import { cn } from "@/lib/utils";
import { useFieldHome } from "../hooks/useFieldHome";
import { TaskCard } from "./TaskCard";
import { WeekChart } from "./WeekChart";

const LINK = "rounded-sm font-medium text-primary hover:underline focus-visible:outline-2 focus-visible:outline-focus";

function HomeSkeleton() {
  return (
    <div aria-busy aria-label="Loading home" className="flex flex-col gap-4">
      <Skeleton className="h-7 w-40 rounded-md" />
      <Skeleton className="h-4 w-56 rounded-md" />
      <Skeleton className="h-16 rounded-lg" />
      <div className="grid gap-4 sm:grid-cols-3">
        <Skeleton className="h-20 rounded-lg" />
        <Skeleton className="h-20 rounded-lg" />
        <Skeleton className="h-20 rounded-lg" />
      </div>
      <Skeleton className="h-36 rounded-lg" />
      <Skeleton className="h-24 rounded-lg" />
    </div>
  );
}

export function FieldHomeScreen() {
  const h = useFieldHome();
  const [picked, setPicked] = useState<number | null>(null);
  const last = Math.max(0, h.week.length - 1);
  const day = h.week[Math.min(picked ?? last, last)];
  const dayLabel = day
    ? new Date(`${day.date}T00:00:00`).toLocaleDateString(undefined, { weekday: "long", day: "numeric", month: "short" })
    : "";

  if (h.error) {
    return <EmptyState icon={CloudOff} title="Couldn't load your work" message={h.error} action={<Button variant="outline" onClick={h.retry}>Try again</Button>} />;
  }
  if (h.isLoading) return <HomeSkeleton />;

  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0">
          <h1 className="text-2xl font-semibold tracking-tight text-text">My work</h1>
          <p className="mt-1 text-sm text-text-subtle">
            {h.hello}
            {h.covers && <> · {h.covers}</>}
          </p>
          {h.status && <p className="mt-1 text-sm font-medium text-text-subtle">{h.status}</p>}
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <Button variant="outline" nativeButton={false} render={<Link href="/user/report" />}>
            <Flag /> Report an issue
          </Button>
          <Button variant="outline" nativeButton={false} render={<Link href="/user/daily" />}>
            <PenLine /> Daily update
          </Button>
        </div>
      </div>

      {h.noBooth ? (
        <EmptyState icon={MapPinOff} title="No booth assigned yet" message="Your leader will add you to a booth. It will appear here automatically." />
      ) : (
        <motion.div variants={stagger} initial="hidden" animate="show" className="flex flex-col gap-4">
          {h.ackError && <p role="alert" className="text-sm text-danger">{h.ackError}</p>}
          <AnimatePresence initial={false}>
            {h.announcements.map((a) => (
              <motion.div key={a.id} layout exit={{ opacity: 0, height: 0, marginTop: -16 }} transition={{ duration: 0.25 }}>
                <Card className="gap-2 border-l-2 border-l-warning px-5">
                  <div className="flex items-center gap-2 text-xs font-medium text-warning-subtle-text">
                    <Megaphone size={14} strokeWidth={1.75} /> Announcement
                    {a.chip && <Lozenge tone={a.chip.tone}>{a.chip.label}</Lozenge>}
                    <span className="ml-auto font-normal text-text-subtle">{a.when}</span>
                  </div>
                  <p className="text-sm font-semibold text-text">{a.title}</p>
                  <p className="text-sm whitespace-pre-wrap text-text">{a.body}</p>
                  {a.require_ack && (
                    <Button variant="outline" size="sm" className="self-start" onClick={() => h.acknowledge(a.id)} disabled={h.acking === a.id}>
                      {h.acking === a.id && <Loader2 className="animate-spin" />}
                      I have read this
                    </Button>
                  )}
                </Card>
              </motion.div>
            ))}
          </AnimatePresence>

          {h.completeError && <p role="alert" className="text-sm text-danger">{h.completeError}</p>}

          <motion.section variants={fadeUp} className="flex flex-col gap-3">
            <SectionHeader
              title="Up next"
              count={h.upNext.length}
              action={<Link href="/user/tasks" className={cn(LINK, "text-sm")}>See all my tasks</Link>}
            />
            {h.upNext.length === 0 ? (
              <EmptyCard>Nothing needs you right now. New work will show up here.</EmptyCard>
            ) : (
              <ul className="flex flex-col gap-2">
                {h.upNext.map((t) => (
                  <li key={t.id}>
                    <TaskCard
                      title={t.title}
                      taskNumber={t.taskNumber}
                      due={t.due}
                      bucket={t.bucket}
                      href={t.marked ? undefined : `/user/tasks/${t.id}`}
                      action={t.marked ? (
                        <span className="flex items-center gap-1.5 text-xs text-text-subtle">
                          Marked done ·
                          <button type="button" onClick={() => h.undo(t.id)} className={LINK}>Undo</button>
                        </span>
                      ) : (
                        <Button variant="outline" size="xs" onClick={() => h.markDone(t.id)}>Mark done</Button>
                      )}
                    />
                  </li>
                ))}
              </ul>
            )}
            {h.more > 0 && <p className="text-xs text-text-subtle">{h.more} more open {h.more === 1 ? "task" : "tasks"} across your booths</p>}
          </motion.section>

          <motion.div variants={fadeUp} className="grid gap-4 sm:grid-cols-3">
            {h.tiles.map((t) => (
              <StatTile key={t.key} label={t.label} value={t.value} icon={t.icon} href={t.href} hint={t.hint} tone={t.tone} />
            ))}
          </motion.div>

          {h.issues.length > 0 && (
            <motion.section variants={fadeUp} className="flex flex-col gap-2">
              <SectionHeader title="Open issues" count={h.issues.length} />
              <Card size="sm" className="gap-0 py-0">
                <ul className="divide-y divide-border">
                  {h.issues.map((i) => (
                    <li key={i.id} className="flex items-start gap-2 px-4 py-3">
                      <span aria-hidden className={cn("mt-1.5 size-2 shrink-0 rounded-full", i.status === "open" ? "bg-danger" : "bg-info")} />
                      <span className="min-w-0 flex-1">
                        <span className="block truncate text-sm text-text">{i.text}</span>
                        <span className="block text-xs text-text-subtle">
                          Booth {i.booth} · {i.status === "open" ? "Open" : "Acknowledged"}
                          {i.mine && " · you reported this"}
                        </span>
                      </span>
                      <span className="shrink-0 text-xs text-text-subtle">{i.age}</span>
                    </li>
                  ))}
                </ul>
              </Card>
            </motion.section>
          )}

          <motion.section variants={fadeUp} className="flex flex-col gap-2">
            <SectionHeader title="Your booths" action={<Link href="/user/booths" className={cn(LINK, "text-sm")}>Manage</Link>} />
            <ul className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
              {h.booths.map((b) => (
                <li key={b.id}>
                  <Link
                    href={b.href}
                    className="flex h-full flex-col gap-3 rounded-lg border border-border bg-surface p-4 transition-colors hover:bg-surface-hover focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-focus"
                  >
                    <span className="flex items-baseline justify-between gap-2">
                      <span className="text-sm font-semibold text-text">Booth {b.number}</span>
                      <span className="truncate text-xs text-text-subtle">{b.village}</span>
                    </span>
                    <span className="flex flex-col gap-1.5">
                      <ProgressBar value={b.percent} aria-label={`Booth ${b.number} task progress`} className="[&_[data-slot=progress-track]]:h-1.5" />
                      <span className="text-xs text-text-subtle">{b.progressLabel}</span>
                    </span>
                    <span className="mt-auto flex items-center justify-between gap-2 text-xs">
                      <span className="text-text-subtle">{b.pending} pending</span>
                      {b.openIssues > 0 && <span className="font-medium text-danger">{b.openIssues} {b.openIssues === 1 ? "issue" : "issues"}</span>}
                    </span>
                  </Link>
                </li>
              ))}
            </ul>
          </motion.section>

          <motion.section variants={fadeUp} className="flex flex-col gap-2">
            <SectionHeader title="This week" action={<span className="text-xs text-text-subtle">Tasks you completed each day</span>} />
            <Card size="sm" className="flex-col gap-3">
              <WeekChart days={h.week} selected={Math.min(picked ?? last, last)} onSelect={setPicked} />
              {day && (
                <div className="flex flex-col gap-2 border-t border-border pt-3">
                  <p className="text-xs text-text-subtle">
                    {day.count === 0 ? `Nothing completed on ${dayLabel}` : `${day.count} completed on ${dayLabel}`}
                  </p>
                  <ul className="flex flex-col gap-2">
                    {day.tasks.map((t) => (
                      <li key={t.id}>
                        <TaskCard title={t.title} taskNumber={t.id} due={`Booth ${t.booth}`} bucket="completed" href={`/user/tasks/${t.id}`} />
                      </li>
                    ))}
                  </ul>
                </div>
              )}
            </Card>
          </motion.section>
        </motion.div>
      )}
    </div>
  );
}
