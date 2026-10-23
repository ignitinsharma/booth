"use client";
import { motion } from "motion/react";
import { ArrowRightLeft, CloudOff, Loader2, MapPinOff } from "lucide-react";
import { EmptyState } from "@/components/shared/EmptyState";
import { PageContainer } from "@/components/layout/PageContainer";
import { PageHeader } from "@/components/layout/PageHeader";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { ProgressBar } from "@/components/ui/progress-bar";
import { Skeleton } from "@/components/ui/skeleton";
import { fadeUp, stagger } from "@/lib/motion";
import { useFieldBooths } from "../hooks/useFieldBooths";
import { Lozenge } from "@/components/ui/lozenge";

export function FieldBoothsScreen() {
  const b = useFieldBooths();
  return (
    <PageContainer>
      <PageHeader title="My booths" description="Assigned by your leader. You can't change this yourself." />

      {b.switchError && <p role="alert" className="text-sm text-danger">{b.switchError}</p>}
      {b.error ? (
        <EmptyState icon={CloudOff} title="Couldn't load your booths" description={b.error} action={<Button variant="outline" onClick={b.retry}>Try again</Button>} />
      ) : b.isLoading ? (
        <div aria-busy aria-label="Loading booths" className="grid auto-rows-fr gap-3 sm:grid-cols-2 xl:grid-cols-3">
          {[0, 1, 2].map((i) => <Skeleton key={i} className="h-40 rounded-lg" />)}
        </div>
      ) : b.noBooth ? (
        <EmptyState icon={MapPinOff} title="No booth assigned yet" description="Your leader will add you to a booth. It will appear here automatically." />
      ) : (
        <motion.ul variants={stagger} initial="hidden" animate="show" className="grid auto-rows-fr gap-3 sm:grid-cols-2 xl:grid-cols-3">
          {b.booths.map((x) => (
            <motion.li key={x.id} variants={fadeUp}>
              <Card className="h-full gap-3 px-5">
                <div className="flex items-center justify-between gap-2">
                  <h2 className="text-base font-semibold text-text">{x.title}</h2>
                  {x.selected && <Lozenge tone="info">Selected</Lozenge>}
                </div>
                <p className="-mt-2 text-xs text-text-subtle">{x.meta}</p>
                <div className="flex flex-col gap-1.5">
                  <div className="flex justify-between text-xs">
                    <span className="text-text">{x.progress}</span>
                    <span className="tabular-nums text-text-subtle">{x.percent}%</span>
                  </div>
                  <ProgressBar value={x.percent} tone={x.tone} aria-label={`${x.title} task progress`} />
                </div>
                {!x.selected && (
                  <Button variant="outline" className="mt-auto h-11 w-full rounded-md" onClick={() => b.switchTo(x.id)} disabled={b.switchingTo !== null}>
                    {b.switchingTo === x.id ? <Loader2 className="animate-spin" /> : <ArrowRightLeft />}
                    {b.switchingTo === x.id ? "Switching…" : "Switch to this booth"}
                  </Button>
                )}
              </Card>
            </motion.li>
          ))}
        </motion.ul>
      )}
    </PageContainer>
  );
}
