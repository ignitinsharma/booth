"use client";
import { motion } from "motion/react";
import { ShieldAlert } from "lucide-react";
import { PageHeader } from "@/components/layout/PageHeader";
import { EmptyState } from "@/components/shared/EmptyState";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { fadeUp, stagger } from "@/lib/motion";
import { cn } from "@/lib/utils";
import { useRoadmap } from "../hooks/useRoadmap";

export function RoadmapScreen() {
  const r = useRoadmap();
  return (
    <div className="flex flex-col gap-6">
      <PageHeader description="What is built, and what comes next" title="Build phases" />

      {r.isForbidden ? (
        <EmptyState icon={ShieldAlert} title="Admins only" description="Ask an admin about what's coming next." />
      ) : r.isLoading ? (
        <div aria-busy aria-label="Loading build phases" className="grid grid-cols-1 items-start gap-4 lg:grid-cols-3">
          {[0, 1, 2].map((i) => <Skeleton key={i} className="h-72 rounded-lg" />)}
        </div>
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
