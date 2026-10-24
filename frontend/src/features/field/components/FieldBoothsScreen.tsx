"use client";
import Link from "next/link";
import { motion } from "motion/react";
import { ArrowLeft, ArrowRightLeft, CloudOff, Loader2, MapPinOff } from "lucide-react";
import { EmptyState } from "@/components/shared/EmptyState";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { ProgressBar } from "@/components/ui/progress-bar";
import { SkeletonCard } from "@/components/skeleton/SkeletonCard";
import { SkeletonCardGrid } from "@/components/skeleton/SkeletonCardGrid";
import { SkeletonLine } from "@/components/skeleton/SkeletonLine";
import { SkeletonPill } from "@/components/skeleton/SkeletonPill";
import { SkeletonRegion } from "@/components/skeleton/SkeletonRegion";
import { fadeUp, stagger } from "@/lib/motion";
import { useFieldBooths } from "../hooks/useFieldBooths";
import { Lozenge } from "@/components/ui/lozenge";

export function FieldBoothsScreen() {
  const b = useFieldBooths();
  return (
    <div className="flex flex-col gap-4">
      <Link href="/user" className="inline-flex w-fit items-center gap-1.5 rounded-md text-sm text-text-subtle hover:text-text">
        <ArrowLeft size={16} strokeWidth={1.75} /> Home
      </Link>
      <div>
        <h1 className="text-2xl font-medium tracking-tight text-text">My booths</h1>
        <p className="text-sm text-text-subtle">Assigned by your leader. You can&apos;t change this yourself.</p>
      </div>

      {b.switchError && <p role="alert" className="text-sm text-danger">{b.switchError}</p>}
      {b.error ? (
        <EmptyState icon={CloudOff} title="Couldn't load your booths" message={b.error} action={<Button variant="outline" onClick={b.retry}>Try again</Button>} />
      ) : b.isLoading ? (
        <SkeletonRegion label="Loading booths">
          <SkeletonCardGrid count={3} columns="grid-cols-1 auto-rows-fr gap-3 sm:grid-cols-2 xl:grid-cols-3">
            {() => (
              <SkeletonCard className="h-full gap-3 px-5">
                <div className="flex items-center justify-between gap-2">
                  <SkeletonLine className="h-5 w-28" />
                  <SkeletonPill className="h-5 w-16" />
                </div>
                <SkeletonLine className="-mt-1 h-3 w-32" />
                <div className="flex flex-col gap-1.5">
                  <div className="flex justify-between gap-3">
                    <SkeletonLine className="h-3 w-24" />
                    <SkeletonLine className="h-3 w-8" />
                  </div>
                  <SkeletonLine className="h-2 w-full rounded-full" />
                </div>
                <SkeletonPill className="mt-auto h-11 w-full" />
              </SkeletonCard>
            )}
          </SkeletonCardGrid>
        </SkeletonRegion>
      ) : b.noBooth ? (
        <EmptyState icon={MapPinOff} title="No booth assigned yet" message="Your leader will add you to a booth. It will appear here automatically." />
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
    </div>
  );
}
