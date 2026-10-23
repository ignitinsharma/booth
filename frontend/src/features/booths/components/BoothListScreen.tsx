"use client";
import { motion } from "motion/react";
import { CloudOff, MapPinOff, Upload, UserPlus } from "lucide-react";
import { PageHeader } from "@/components/layout/PageHeader";
import { EmptyState } from "@/components/shared/EmptyState";
import { Button } from "@/components/ui/button";
import { ButtonLink } from "@/components/ui/button-link";
import { ImportButton } from "@/features/admin/components/ImportButton";
import { PageTabs } from "@/components/ui/page-tabs";
import { SearchInput } from "@/components/ui/search-input";
import { Skeleton } from "@/components/ui/skeleton";
import { fadeUp, stagger } from "@/lib/motion";
import { useBoothList } from "../hooks/useBoothList";
import { BoothCard } from "./BoothCard";

export function BoothListScreen() {
  const list = useBoothList();

  return (
    <div className="flex flex-col gap-6">
      <PageHeader
        description={list.subtitle || " "}
        title="Booths"
        actions={
          <>
            {list.canImport && (
              <ImportButton variant="outline">
                <Upload /> Import CSV
              </ImportButton>
            )}
            {list.canAssign && (
              <ButtonLink href="/assign">
                <UserPlus /> Assign person
              </ButtonLink>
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
          description={list.error}
          action={<Button variant="outline" onClick={list.retry}>Try again</Button>}
        />
      ) : list.isLoading ? (
        <div aria-busy aria-label="Loading booths" className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3">
          {Array.from({ length: 6 }, (_, i) => <Skeleton key={i} className="h-40 rounded-lg" />)}
        </div>
      ) : list.booths.length === 0 ? (
        <EmptyState
          icon={MapPinOff}
          title="No booths match"
          description="Try another filter or search."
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
