"use client";
import Link from "next/link";
import { AnimatePresence, motion } from "motion/react";
import { CloudOff, Flag, Loader2, MapPinOff, Megaphone, PenLine, type LucideIcon } from "lucide-react";
import { EmptyState } from "@/components/shared/EmptyState";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Lozenge } from "@/components/ui/lozenge";
import { ProgressBar } from "@/components/ui/progress-bar";
import { Skeleton } from "@/components/ui/skeleton";
import { fadeUp, stagger } from "@/lib/motion";
import { cn } from "@/lib/utils";
import { useFieldHome } from "../hooks/useFieldHome";
import { BoothCard } from "./BoothCard";
import { WeekBars } from "./WeekBars";

function StatCard({ icon: Icon, label, value, tone }: { icon: LucideIcon; label: string; value: number; tone?: string }) {
  return (
    <div className="flex flex-col gap-2 rounded-lg border border-border bg-card px-4 py-3 shadow-card">
      <span className="flex items-center gap-1.5 text-xs font-medium text-text-subtle">
        <Icon size={14} strokeWidth={1.75} /> {label}
      </span>
      <span className={cn("text-2xl font-semibold tabular-nums text-text", tone)}>{value}</span>
    </div>
  );
}

function HomeSkeleton() {
  return (
    <div aria-busy aria-label="Loading home" className="flex flex-col gap-4">
      <Skeleton className="h-7 w-48 rounded-md" />
      <Skeleton className="h-4 w-36 rounded-md" />
      <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
        {[0, 1, 2, 3].map((i) => <Skeleton key={i} className="h-20 rounded-lg" />)}
      </div>
      <Skeleton className="h-24 rounded-lg" />
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-3">
        {[0, 1, 2].map((i) => <Skeleton key={i} className="h-36 rounded-lg" />)}
      </div>
    </div>
  );
}

export function FieldHomeScreen() {
  const h = useFieldHome();

  if (h.error) {
    return <EmptyState icon={CloudOff} title="Couldn't load your home page" message={h.error} action={<Button variant="outline" onClick={h.retry}>Try again</Button>} />;
  }
  if (h.isLoading) return <HomeSkeleton />;

  return (
    <div className="flex flex-col gap-4">
      <div>
        <h1 className="text-2xl font-medium tracking-tight text-text">{h.hello} 👋</h1>
        {h.covers && <p className="text-sm text-text-subtle">{h.covers}</p>}
      </div>

      {h.noBooth ? (
        <EmptyState icon={MapPinOff} title="No booth assigned yet" message="Your leader will add you to a booth. It will appear here automatically." />
      ) : (
        <motion.div variants={stagger} initial="hidden" animate="show" className="flex flex-col gap-4">
          {h.ackError && <p role="alert" className="text-sm text-danger">{h.ackError}</p>}
          <AnimatePresence initial={false}>
            {h.announcements.map((a) => (
              <motion.div key={a.id} layout exit={{ opacity: 0, height: 0, marginTop: -16 }} transition={{ duration: 0.25 }}>
                <Card className="gap-2 border-warning-subtle bg-warning-subtle/40 px-5">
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

          <motion.div variants={fadeUp} className="grid grid-cols-2 gap-3 md:grid-cols-4">
            {h.totals.map((t) => <StatCard key={t.key} icon={t.icon} label={t.label} value={t.value} tone={t.tone} />)}
          </motion.div>

          <motion.div variants={fadeUp}>
            <Card className="gap-3 px-5 shadow-card">
              <div className="flex items-center justify-between">
                <p className="text-sm font-medium text-text">Overall progress</p>
                <span className="text-xs tabular-nums text-text-subtle">{h.progress.percent}%</span>
              </div>
              <ProgressBar value={h.progress.percent} aria-label="Overall task progress" />
              <p className="text-xs text-text-subtle">{h.progress.done} of {h.progress.total} tasks done across your booths</p>
            </Card>
          </motion.div>

          <motion.div variants={fadeUp} className="grid grid-cols-2 gap-3">
            <Link href="/user/report" className="flex items-center gap-3 rounded-lg border border-border bg-card px-4 py-3 shadow-card transition-colors hover:bg-surface-hover focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-focus">
              <span className="flex size-9 shrink-0 items-center justify-center rounded-md bg-warning-subtle text-text"><Flag size={18} strokeWidth={1.75} /></span>
              <span className="min-w-0 text-sm font-semibold text-text">Report an issue</span>
            </Link>
            <Link href="/user/daily" className="flex items-center gap-3 rounded-lg border border-border bg-card px-4 py-3 shadow-card transition-colors hover:bg-surface-hover focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-focus">
              <span className="flex size-9 shrink-0 items-center justify-center rounded-md bg-discovery-subtle text-text"><PenLine size={18} strokeWidth={1.75} /></span>
              <span className="min-w-0 text-sm font-semibold text-text">Daily update</span>
            </Link>
          </motion.div>

          <motion.div variants={fadeUp} className="flex flex-col gap-3">
            <h2 className="text-sm font-semibold text-text">Your booths</h2>
            {h.switchError && <p role="alert" className="text-sm text-danger">{h.switchError}</p>}
            <div className={cn("grid grid-cols-1 gap-3 transition-opacity sm:grid-cols-2 xl:grid-cols-3", h.switchingTo !== null && "opacity-60")}>
              {h.booths.map((b) => <BoothCard key={b.id} b={b} onOpen={h.openBooth} busy={h.switchingTo !== null} />)}
            </div>
          </motion.div>

          <motion.div variants={fadeUp}>
            <Card className="gap-4 px-5 shadow-card">
              <div>
                <p className="text-sm font-medium text-text">This week</p>
                <p className="text-xs text-text-subtle">Tasks you completed each day</p>
              </div>
              <WeekBars items={h.week} max={h.weekMax} />
            </Card>
          </motion.div>
        </motion.div>
      )}
    </div>
  );
}
