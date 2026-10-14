"use client";
import Link from "next/link";
import { motion } from "motion/react";
import { Activity, ClipboardPlus, CloudOff, MapPin, UserPlus, Users } from "lucide-react";
import { PageHeader } from "@/components/layout/PageHeader";
import { EmptyState } from "@/components/shared/EmptyState";
import { StatTile } from "@/components/shared/StatTile";
import { Button } from "@/components/ui/button";
import { SearchInput } from "@/components/ui/search-input";
import { fadeUp, stagger } from "@/lib/motion";
import { useDashboard } from "../hooks/useDashboard";
import { ActivityCard } from "./ActivityCard";
import { AttentionCard } from "./AttentionCard";
import { DashboardSkeleton } from "./DashboardSkeleton";
import { HealthCard } from "./HealthCard";
import { IssuesCard } from "./IssuesCard";

export function DashboardScreen() {
  const d = useDashboard();

  if (d.error && !d.stats) {
    return (
      <EmptyState
        icon={CloudOff}
        title="Couldn't load the dashboard"
        message={d.error}
        action={<Button variant="outline" onClick={d.retry}>Try again</Button>}
      />
    );
  }
  if (d.isLoading || !d.stats || !d.health || !d.issues) return <DashboardSkeleton />;

  return (
    <motion.div variants={stagger} initial="hidden" animate="show" className="flex flex-col gap-6">
      <motion.div variants={fadeUp}>
        <PageHeader
          eyebrow={d.subtitle}
          title={d.title}
          actions={
            <>
              <SearchInput action="/search" placeholder="Search booths, villages, people…" className="w-full sm:w-72" />
              {d.canAssignTask && (
                <Button variant="outline" nativeButton={false} render={<Link href="/tasks/new" />}>
                  <ClipboardPlus /> Assign task
                </Button>
              )}
              {d.canAssignPeople && (
                <Button nativeButton={false} render={<Link href="/assign" />}>
                  <UserPlus /> Assign person
                </Button>
              )}
            </>
          }
        />
      </motion.div>

      <motion.div variants={fadeUp} className="grid grid-cols-1 gap-4 sm:grid-cols-3">
        <StatTile label="Booths" value={d.stats.booths} icon={MapPin} href="/booths" />
        <StatTile label="People" value={d.stats.people} icon={Users} href="/people" />
        <StatTile label="Activities today" value={d.stats.activitiesToday} icon={Activity} />
      </motion.div>

      {/* phone: attention, health, issues, activity · desktop (xl): health+issues | attention | activity */}
      <div className="grid grid-cols-1 items-start gap-4 md:grid-cols-2 xl:grid-cols-12">
        <motion.div variants={fadeUp} className="md:col-span-2 xl:order-2 xl:col-span-6">
          <AttentionCard rows={d.attention} />
        </motion.div>
        <motion.div variants={fadeUp} className="flex flex-col gap-4 xl:order-1 xl:col-span-3">
          <HealthCard {...d.health} />
          <IssuesCard {...d.issues} />
        </motion.div>
        <motion.div variants={fadeUp} className="xl:order-3 xl:col-span-3">
          <ActivityCard items={d.feed} />
        </motion.div>
      </div>
    </motion.div>
  );
}
