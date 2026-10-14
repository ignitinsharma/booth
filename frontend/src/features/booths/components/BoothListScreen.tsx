"use client";
import Link from "next/link";
import { motion } from "motion/react";
import { CloudOff, MapPinOff, Search, Upload, UserPlus } from "lucide-react";
import { PageHeader } from "@/components/layout/PageHeader";
import { EmptyState } from "@/components/shared/EmptyState";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { PillTabs } from "@/components/ui/pill-tabs";
import { Skeleton } from "@/components/ui/skeleton";
import { fadeUp, stagger } from "@/lib/motion";
import { useBoothList } from "../hooks/useBoothList";
import { BoothCard } from "./BoothCard";

export function BoothListScreen() {
  const list = useBoothList();

  return (
    <div className="flex flex-col gap-6">
      <PageHeader
        eyebrow={list.subtitle || " "}
        title="Booths"
        actions={
          <>
            {list.canImport && (
              <Button variant="outline" nativeButton={false} render={<Link href="/admin/import" />}>
                <Upload /> Import CSV
              </Button>
            )}
            {list.canAssign && (
              <Button nativeButton={false} render={<Link href="/assign" />}>
                <UserPlus /> Assign person
              </Button>
            )}
          </>
        }
      />

      <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
        <PillTabs label="Filter booths" items={list.filters} value={list.filter} onChange={list.setFilter} />
        <div className="relative lg:w-80">
          <Search size={18} strokeWidth={1.75} className="pointer-events-none absolute top-1/2 left-4 -translate-y-1/2 text-ink-subtle" />
          <Input
            type="search"
            value={list.query}
            onChange={(e) => list.setQuery(e.target.value)}
            placeholder="Booth number, village or person"
            aria-label="Search booths"
            className="bg-surface/70 pl-11"
          />
        </div>
      </div>

      {list.error ? (
        <EmptyState
          icon={CloudOff}
          title="Couldn't load booths"
          message={list.error}
          action={<Button variant="outline" onClick={list.retry}>Try again</Button>}
        />
      ) : list.isLoading ? (
        <div aria-busy aria-label="Loading booths" className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3">
          {Array.from({ length: 6 }, (_, i) => <Skeleton key={i} className="h-40 rounded-card" />)}
        </div>
      ) : list.booths.length === 0 ? (
        <EmptyState
          icon={MapPinOff}
          title="No booths match"
          message="Try another filter or search."
          action={list.isFiltered && <Button variant="outline" onClick={list.clear}>Clear filters</Button>}
        />
      ) : (
        <motion.ul variants={stagger} initial="hidden" animate="show" className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3">
          {list.booths.map((b) => (
            <motion.li key={b.id} variants={fadeUp} className="flex flex-col">
              <BoothCard
                id={b.id}
                number={b.number}
                village={b.village}
                electorsText={b.electorsText}
                peopleText={b.peopleText}
                workText={b.workText}
                score={b.score}
                overdue={b.overdue_tasks}
                health={b.health}
              />
            </motion.li>
          ))}
        </motion.ul>
      )}
    </div>
  );
}
