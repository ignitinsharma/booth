"use client";
import Link from "next/link";
import { AnimatePresence, motion } from "motion/react";
import { CheckCheck, CloudOff, Flag, MapPinOff, PenLine } from "lucide-react";
import { EmptyState } from "@/components/shared/EmptyState";
import { PageContainer } from "@/components/layout/PageContainer";
import { PageHeader } from "@/components/layout/PageHeader";
import { SectionHeader } from "@/components/shared/SectionHeader";
import { StatTile } from "@/components/shared/StatTile";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { ProgressBar } from "@/components/ui/progress-bar";
import { Skeleton } from "@/components/ui/skeleton";
import { fadeUp, stagger } from "@/lib/motion";
import { cn } from "@/lib/utils";
import { useFieldHome } from "../hooks/useFieldHome";
import { ReportIssueButton } from "./ReportIssueButton";
import { DailyUpdateButton } from "./DailyUpdateButton";
import { FieldAnnouncementCard } from "./FieldAnnouncementCard";
import { TaskCard } from "./TaskCard";
import { WeekChart } from "./WeekChart";

const LINK = "rounded-sm font-medium text-primary hover:underline focus-visible:outline-2 focus-visible:outline-focus";

function HomeSkeleton() {
  return (
    <div aria-busy aria-label="Loading home" className="flex flex-col gap-4">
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
  const weekTotal = h.week.reduce((n, d) => n + d.count, 0);
  const header = (
    <PageHeader
      title="My work"
      description={<>{h.hello}{h.covers && <> · {h.covers}</>}{h.status && <span className="block font-medium">{h.status}</span>}</>}
      actions={
        <>
          <ReportIssueButton variant="outline"><Flag /> Report an issue</ReportIssueButton>
          <DailyUpdateButton variant="outline"><PenLine /> Daily update</DailyUpdateButton>
        </>
      }
      className="bg-grid-pattern"
    />
  );

  if (h.error) {
    return <PageContainer>{header}<EmptyState icon={CloudOff} title="Couldn't load your work" description={h.error} action={<Button variant="outline" onClick={h.retry}>Try again</Button>} /></PageContainer>;
  }
  if (h.isLoading) return <PageContainer>{header}<HomeSkeleton /></PageContainer>;

  return (
    <PageContainer>
      {header}

      {h.noBooth ? (
        <EmptyState icon={MapPinOff} title="No booth assigned yet" description="Your leader will add you to a booth. It will appear here automatically." />
      ) : (
        <motion.div variants={stagger} initial="hidden" animate="show" className="flex flex-col gap-4">
          {h.ackError && <p role="alert" className="text-sm text-danger">{h.ackError}</p>}
          {h.announcements.length > 0 && (
            <SectionHeader title="New announcements"
                           action={<Link href="/user/announcements" className={cn(LINK, "text-sm")}>View all announcements</Link>} />
          )}
          <AnimatePresence initial={false}>
            {h.announcements.map((a) => (
              <motion.div key={a.id} layout exit={{ opacity: 0, height: 0, marginTop: -16 }} transition={{ duration: 0.25 }}>
                <FieldAnnouncementCard announcement={a} onRead={h.acknowledge} reading={h.acking === a.id} />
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
              <EmptyState size="compact" icon={CheckCheck} title="Nothing needs you right now" description="New work will show up here." />
            ) : (
              <ul className="flex flex-col gap-2">
                {h.upNext.map((t) => (
                  <li key={t.id}>
                    <TaskCard
                      title={t.title}
                      taskNumber={t.taskNumber}
                      due={t.due}
                      bucket={t.bucket}
                      taskId={t.marked ? undefined : t.id}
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
            <SectionHeader title="This week" action={<span className="text-xs text-text-subtle">{weekTotal} completed this week</span>} />
            <Card className="p-4">
              <WeekChart days={h.week} />
            </Card>
          </motion.section>
        </motion.div>
      )}
    </PageContainer>
  );
}
