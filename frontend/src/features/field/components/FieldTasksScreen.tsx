"use client";
import Link from "next/link";
import { motion } from "motion/react";
import { ChevronRight, ClipboardCheck, CloudOff, MapPinOff } from "lucide-react";
import { EmptyState } from "@/components/shared/EmptyState";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { fadeUp, stagger } from "@/lib/motion";
import { cn } from "@/lib/utils";
import { useFieldTasks } from "../hooks/useFieldTasks";
import { BoothSwitch } from "./BoothSwitch";

export function FieldTasksScreen() {
  const t = useFieldTasks();
  return (
    <div className="flex flex-col gap-4">
      <h1 className="text-2xl font-medium tracking-tight text-ink">My tasks</h1>

      {t.error ? (
        <EmptyState icon={CloudOff} title="Couldn't load your tasks" message={t.error} action={<Button variant="outline" onClick={t.retry}>Try again</Button>} />
      ) : t.isLoading ? (
        <div aria-busy aria-label="Loading tasks" className="flex flex-col gap-3">
          <Skeleton className="h-4 w-40 rounded-pill" />
          {[0, 1, 2, 3].map((i) => <Skeleton key={i} className="h-24 rounded-card" />)}
        </div>
      ) : t.noBooth ? (
        <EmptyState icon={MapPinOff} title="No booth assigned yet" message="Your leader will add you to a booth. It will appear here automatically." />
      ) : (
        <>
          <BoothSwitch s={t.booth} />
          <div className={cn("flex flex-col gap-3 transition-opacity", t.booth.isSwitching && "opacity-60")}>
            <p className="text-xs font-medium tracking-wide text-ink-muted uppercase">{t.boothLabel}</p>
            {t.tasks.length === 0 ? (
              <EmptyState icon={ClipboardCheck} title="No tasks here right now" message="Tasks your leader gives you at this booth show up here." />
            ) : (
              <motion.ul variants={stagger} initial="hidden" animate="show" className="flex flex-col gap-3">
                {t.tasks.map((x) => (
                  <motion.li key={x.id} variants={fadeUp}>
                    <Link
                      href={`/m/tasks/${x.id}`}
                      style={{ borderLeftColor: x.edge }}
                      className={cn(
                        "group flex items-center gap-3 rounded-card border border-l-4 border-border/60 bg-card px-4 py-3.5 shadow-card transition-[translate,box-shadow] hover:-translate-y-0.5 hover:shadow-pop focus-visible:outline-2 focus-visible:outline-dark active:scale-[0.99]",
                        x.done && "opacity-70"
                      )}
                    >
                      <span className="flex min-w-0 flex-1 flex-col gap-1.5">
                        <span className="flex items-center justify-between gap-2">
                          <span className={cn("rounded-pill px-2 py-0.5 text-xs font-medium", x.chip.className)}>{x.chip.label}</span>
                          <span className={cn("text-xs tabular-nums", x.overdue ? "text-data-red" : "text-ink-muted")}>{x.due}</span>
                        </span>
                        <span className={cn("text-sm font-semibold text-ink", x.done && "line-through decoration-ink-subtle")}>{x.title}</span>
                        <span className="text-xs text-ink-muted">{x.sub}</span>
                      </span>
                      <ChevronRight size={18} strokeWidth={1.75} className="shrink-0 text-ink-subtle transition-transform group-hover:translate-x-0.5" />
                    </Link>
                  </motion.li>
                ))}
              </motion.ul>
            )}
          </div>
        </>
      )}
    </div>
  );
}
