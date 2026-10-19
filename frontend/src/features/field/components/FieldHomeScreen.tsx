"use client";
import Link from "next/link";
import { AnimatePresence, motion } from "motion/react";
import { AlertCircle, ChevronRight, CloudOff, Flag, Flame, ListTodo, Loader2, MapPin, MapPinOff, Megaphone, PenLine } from "lucide-react";
import { EmptyState } from "@/components/shared/EmptyState";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Lozenge } from "@/components/ui/lozenge";
import { ProgressBar } from "@/components/ui/progress-bar";
import { Skeleton } from "@/components/ui/skeleton";
import { fadeUp, stagger } from "@/lib/motion";
import { cn } from "@/lib/utils";
import { useFieldHome } from "../hooks/useFieldHome";
import { UpNext } from "./UpNext";
import { WeekStrip } from "./WeekStrip";

const STAT_ICON = { tasks: ListTodo, issues: AlertCircle, booths: MapPin, streak: Flame } as const;

const BOOTH_ROW =
  "group grid w-full grid-cols-[minmax(0,1fr)_auto] items-start gap-x-4 gap-y-2 px-4 py-3 text-left transition-colors hover:bg-surface-hover focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-focus md:grid-cols-[minmax(0,1fr)_minmax(12rem,1.4fr)_auto] md:items-center";

function HomeSkeleton() {
  return (
    <div aria-busy aria-label="Loading home" className="flex flex-col gap-4">
      <Skeleton className="h-7 w-40 rounded-md" />
      <Skeleton className="h-4 w-56 rounded-md" />
      <Skeleton className="h-[74px] rounded-lg" />
      <div className="flex flex-col gap-3">
        <Skeleton className="h-5 w-28 rounded-md" />
        <div className="grid gap-3 sm:grid-cols-2">
          <Skeleton className="h-28 rounded-lg" />
          <Skeleton className="h-28 rounded-lg" />
        </div>
      </div>
      <Skeleton className="h-36 rounded-lg" />
      <Skeleton className="h-20 rounded-lg" />
    </div>
  );
}

export function FieldHomeScreen() {
  const h = useFieldHome();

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

          <motion.div variants={fadeUp}>
            <UpNext rows={h.upNext} onComplete={h.completeTask} />
          </motion.div>

          <motion.dl variants={fadeUp} className="grid grid-cols-2 divide-border rounded-lg border border-border bg-surface md:grid-cols-4 md:divide-x">
            {h.totals.map((t) => {
              const Icon = STAT_ICON[t.key as keyof typeof STAT_ICON];
              return (
                <div key={t.key} className="flex flex-col gap-1 px-4 py-3">
                  <dt className="flex items-center gap-1.5 text-xs text-text-subtle">
                    <Icon size={14} strokeWidth={1.75} className="text-text-subtlest" aria-hidden />
                    {t.label}
                  </dt>
                  <dd className={cn("text-xl leading-6 font-semibold tabular-nums text-text", t.tone)}>{t.value}</dd>
                </div>
              );
            })}
          </motion.dl>

          <motion.section variants={fadeUp} className="flex flex-col gap-2">
            <div className="flex items-baseline justify-between">
              <h2 className="text-base font-semibold text-text">Your booths</h2>
              <Link href="/user/booths" className="rounded-sm text-sm font-medium text-primary hover:underline focus-visible:outline-2 focus-visible:outline-focus">
                Manage
              </Link>
            </div>
            {h.switchError && <p role="alert" className="text-sm text-danger">{h.switchError}</p>}
            <div className={cn("overflow-hidden rounded-lg border border-border bg-surface transition-opacity", h.switchingTo !== null && "opacity-60")}>
              <ul className="divide-y divide-border">
                {h.booths.map((b) => (
                  <li key={b.id}>
                    <button type="button" onClick={() => h.openBooth(b.id)} disabled={h.switchingTo !== null} className={BOOTH_ROW}>
                      <span className="min-w-0">
                        <span className="block text-sm font-semibold text-text">{b.title}</span>
                        <span className="block truncate text-xs text-text-subtle">{b.village}</span>
                      </span>

                      <span className="col-span-2 row-start-2 flex flex-col gap-1 md:col-span-1 md:col-start-2 md:row-start-1 md:max-w-[26rem]">
                        <span className="flex items-center gap-2">
                          <ProgressBar
                            value={b.percent}
                            aria-label={`${b.title} task progress`}
                            className="flex-1 [&_[data-slot=progress-track]]:h-1.5"
                          />
                          <span className="w-9 text-right text-xs tabular-nums text-text-subtle">{b.percent}%</span>
                        </span>
                        <span className="text-xs text-text-subtle">{b.progressLabel}</span>
                      </span>

                      <span className="col-start-2 row-start-1 flex items-center gap-2 justify-self-end md:col-start-3">
                        <span className="text-xs text-text-subtle">{b.pending} pending</span>
                        {b.openIssues > 0 && <span className="text-xs font-medium text-danger">{b.openIssues} {b.openIssues === 1 ? "issue" : "issues"}</span>}
                        <ChevronRight size={16} strokeWidth={1.75} className="shrink-0 text-text-subtlest transition-transform group-hover:translate-x-0.5" />
                      </span>
                    </button>
                  </li>
                ))}
              </ul>
            </div>
          </motion.section>

          <motion.section variants={fadeUp} className="flex flex-col gap-2">
            <div className="flex items-baseline justify-between">
              <h2 className="text-base font-semibold text-text">This week</h2>
              <span className="text-xs text-text-subtle">Tasks you completed each day</span>
            </div>
            <WeekStrip items={h.week} />
          </motion.section>
        </motion.div>
      )}
    </div>
  );
}
