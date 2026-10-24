"use client";
import { motion } from "motion/react";
import { ShieldAlert } from "lucide-react";
import { PageHeader } from "@/components/layout/PageHeader";
import { EmptyState } from "@/components/shared/EmptyState";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { SkeletonCard } from "@/components/skeleton/SkeletonCard";
import { SkeletonCardGrid } from "@/components/skeleton/SkeletonCardGrid";
import { SkeletonLine } from "@/components/skeleton/SkeletonLine";
import { SkeletonRegion } from "@/components/skeleton/SkeletonRegion";
import { fadeUp, stagger } from "@/lib/motion";
import { cn } from "@/lib/utils";
import { useRoadmap } from "../hooks/useRoadmap";

export function RoadmapScreen() {
  const r = useRoadmap();
  return (
    <div className="flex flex-col gap-6">
      <PageHeader eyebrow="What is built, and what comes next" title="Build phases" />

      {r.isForbidden ? (
        <EmptyState icon={ShieldAlert} title="Admins only" message="Ask an admin about what's coming next." />
      ) : r.isLoading ? (
        <SkeletonRegion label="Loading build phases">
          <SkeletonCardGrid count={3} columns="grid-cols-1 items-start gap-4 lg:grid-cols-3">
            {() => (
              <SkeletonCard className="gap-4 px-5 py-5">
                <div className="flex items-baseline justify-between gap-3">
                  <SkeletonLine className="h-5 w-32" />
                  <SkeletonLine className="h-3 w-12" />
                </div>
                <div className="flex flex-col gap-3">
                  {Array.from({ length: 5 }, (_, i) => (
                    <div key={i} className="flex items-start gap-2.5">
                      <SkeletonLine className="mt-1.5 size-1.5 shrink-0 rounded-full" />
                      <SkeletonLine className="h-3.5 w-full" />
                    </div>
                  ))}
                </div>
              </SkeletonCard>
            )}
          </SkeletonCardGrid>
        </SkeletonRegion>
      ) : (
        <motion.div variants={stagger} initial="hidden" animate="show" className="grid grid-cols-1 items-start gap-4 lg:grid-cols-3">
          {r.phases.map((p) => (
            <motion.div key={p.title} variants={fadeUp}>
              <Card className={cn("border-t-4", p.edge)}>
                <CardHeader>
                  <CardTitle className="flex items-baseline justify-between gap-3">
                    {p.title}
                    <span className="text-xs font-normal text-text-subtle">{p.count}</span>
                  </CardTitle>
                </CardHeader>
                <CardContent>
                  <ul className="flex flex-col gap-2.5">
                    {p.items.map((item) => (
                      <li key={item} className="flex items-start gap-2.5 text-sm text-text">
                        <span className={cn("mt-1.5 size-1.5 shrink-0 rounded-full", p.dot)} aria-hidden />
                        {item}
                      </li>
                    ))}
                  </ul>
                </CardContent>
              </Card>
            </motion.div>
          ))}
        </motion.div>
      )}
    </div>
  );
}
