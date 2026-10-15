"use client";
import Link from "next/link";
import { AnimatePresence, motion } from "motion/react";
import { ChevronRight, CloudOff, Loader2, Megaphone, MapPinOff } from "lucide-react";
import { EmptyState } from "@/components/shared/EmptyState";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { PillTabs } from "@/components/ui/pill-tabs";
import { Skeleton } from "@/components/ui/skeleton";
import { fadeUp, stagger } from "@/lib/motion";
import { cn } from "@/lib/utils";
import { useFieldHome } from "../hooks/useFieldHome";

function HomeSkeleton() {
  return (
    <div aria-busy aria-label="Loading home" className="flex flex-col gap-4">
      <Skeleton className="h-7 w-48 rounded-pill" />
      <Skeleton className="h-4 w-36 rounded-pill" />
      <Skeleton className="h-32 rounded-card" />
      {[0, 1, 2, 3, 4].map((i) => <Skeleton key={i} className="h-16 rounded-card" />)}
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
        <h1 className="text-2xl font-medium tracking-tight text-ink">{h.hello} 👋</h1>
        {h.covers && <p className="text-sm text-ink-muted">{h.covers}</p>}
      </div>

      {h.noBooth ? (
        <EmptyState icon={MapPinOff} title="No booth assigned yet" message="Your leader will add you to a booth. It will appear here automatically." />
      ) : (
        <motion.div variants={stagger} initial="hidden" animate="show" className={cn("flex flex-col gap-4 transition-opacity", h.isSwitching && "opacity-60")}>
          {h.showSwitch && (
            <motion.div variants={fadeUp}>
              <PillTabs label="Current booth" items={h.boothItems} value={h.boothValue} onChange={h.setBooth} />
            </motion.div>
          )}

          <motion.div variants={fadeUp}>
            <Card className="gap-4 px-5">
              <p className="text-sm font-medium text-ink">{h.boothTitle}</p>
              <dl className="grid grid-cols-3 gap-2">
                {h.stats.map((s) => (
                  <div key={s.label}>
                    <dd className={cn("text-2xl font-medium tabular-nums text-ink", s.tone)}>{s.value}</dd>
                    <dt className="text-xs text-ink-muted">{s.label}</dt>
                  </div>
                ))}
              </dl>
            </Card>
          </motion.div>

          {h.ackError && <p role="alert" className="text-sm text-data-red">{h.ackError}</p>}
          <AnimatePresence initial={false}>
            {h.announcements.map((a) => (
              <motion.div key={a.id} layout exit={{ opacity: 0, height: 0, marginTop: -16 }} transition={{ duration: 0.25 }}>
                <Card className="gap-2 border-tint-peach bg-tint-peach/40 px-5">
                  <div className="flex items-center gap-2 text-xs font-medium text-data-orange">
                    <Megaphone size={14} strokeWidth={1.75} /> Announcement
                    {a.chip && <span className={cn("rounded-pill px-2 py-0.5", a.chip.className)}>{a.chip.label}</span>}
                    <span className="ml-auto font-normal text-ink-muted">{a.when}</span>
                  </div>
                  <p className="text-sm font-semibold text-ink">{a.title}</p>
                  <p className="text-sm whitespace-pre-wrap text-ink">{a.body}</p>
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

          {h.tiles.map((t) => (
            <motion.div key={t.href} variants={fadeUp}>
              <Link
                href={t.href}
                className="group flex items-center gap-4 rounded-card border border-border/60 bg-card px-4 py-3.5 shadow-card transition-[translate,box-shadow] hover:-translate-y-0.5 hover:shadow-pop focus-visible:outline-2 focus-visible:outline-dark active:scale-[0.99]"
              >
                <span className={cn("flex size-11 shrink-0 items-center justify-center rounded-pill text-ink", t.tint)}>
                  <t.icon size={20} strokeWidth={1.75} />
                </span>
                <span className="min-w-0 flex-1">
                  <span className="block text-sm font-semibold text-ink">{t.title}</span>
                  <span className="block truncate text-xs text-ink-muted">{t.sub}</span>
                </span>
                <ChevronRight size={18} strokeWidth={1.75} className="text-ink-subtle transition-transform group-hover:translate-x-0.5" />
              </Link>
            </motion.div>
          ))}
        </motion.div>
      )}
    </div>
  );
}
