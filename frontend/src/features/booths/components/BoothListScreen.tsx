"use client";
import Link from "next/link";
import { motion } from "motion/react";
import { CloudOff, MapPinOff, Upload, UserPlus } from "lucide-react";
import { PageHeader } from "@/components/layout/PageHeader";
import { EmptyState } from "@/components/shared/EmptyState";
import { Button } from "@/components/ui/button";
import { ImportButton } from "@/features/admin/components/ImportButton";
import { PageTabs } from "@/components/ui/page-tabs";
import { SearchInput } from "@/components/ui/search-input";
import { fadeUp, stagger } from "@/lib/motion";
import { useBoothList } from "../hooks/useBoothList";
import { BoothCard } from "./BoothCard";
import { BoothCardSkeleton } from "./BoothLoadingSkeletons";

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
              <ImportButton variant="outline">
                <Upload /> Import CSV
              </ImportButton>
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
        <PageTabs className="lg:shrink-0" label="Filter booths" items={list.filters} value={list.filter} onChange={list.setFilter} />
        <SearchInput value={list.query} onChange={list.setQuery} placeholder="Booth number, village or person" expandFrom="lg" />
      </div>

      {list.error ? (
        <EmptyState
          icon={CloudOff}
          title="Couldn't load booths"
          message={list.error}
          action={<Button variant="outline" onClick={list.retry}>Try again</Button>}
        />
      ) : list.isLoading ? (
        <div role="status" aria-busy="true" aria-label="Loading booths" className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3">
          {Array.from({ length: 6 }, (_, i) => <BoothCardSkeleton key={i} />)}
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
