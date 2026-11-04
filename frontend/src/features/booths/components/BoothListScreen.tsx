"use client";
import { motion } from "motion/react";
import { CloudOff, MapPinOff, Upload, UserPlus } from "lucide-react";
import { PageHeader } from "@/components/layout/PageHeader";
import { EmptyState } from "@/components/shared/EmptyState";
import { Button } from "@/components/ui/button";
import { ImportButton } from "@/features/admin/components/ImportButton";
import { PageTabs } from "@/components/ui/page-tabs";
import { SearchInput } from "@/components/ui/search-input";
import { SkeletonCard } from "@/components/skeleton/SkeletonCard";
import { SkeletonCardGrid } from "@/components/skeleton/SkeletonCardGrid";
import { SkeletonLine } from "@/components/skeleton/SkeletonLine";
import { SkeletonPill } from "@/components/skeleton/SkeletonPill";
import { SkeletonRegion } from "@/components/skeleton/SkeletonRegion";
import { fadeUp, stagger } from "@/lib/motion";
import { useInfiniteScroll } from "@/hooks/useInfiniteScroll";
import { useBoothList } from "../hooks/useBoothList";
import { BoothCard } from "./BoothCard";
import { useAssignStore } from "@/features/assign/store";

export function BoothListScreen() {
  const list = useBoothList();
  const sentinel = useInfiniteScroll(!!list.hasNextPage && !list.isFetchingNextPage && !list.error, list.loadMore);
  const skeletonCards = (count: number) => (
    <SkeletonCardGrid count={count}>
      {() => (
        <SkeletonCard className="h-full gap-3 px-5">
          <div className="flex items-start justify-between gap-3">
            <div className="flex min-w-0 flex-1 flex-col gap-2">
              <SkeletonLine className="h-5 w-24" />
              <SkeletonLine className="h-3 w-40 max-w-full" />
            </div>
            <SkeletonPill />
          </div>
          <SkeletonLine className="h-4 w-48 max-w-full" />
          <div className="mt-auto flex items-center justify-between gap-3 border-t border-border/60 pt-3">
            <SkeletonLine className="h-3 w-32" />
            <SkeletonLine className="h-3 w-16" />
          </div>
        </SkeletonCard>
      )}
    </SkeletonCardGrid>
  );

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
              <Button onClick={() => useAssignStore.getState().open()}>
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

      {list.error && !list.hasRows ? (
        <EmptyState
          icon={CloudOff}
          title="Couldn't load booths"
          message={list.error}
          action={<Button variant="outline" onClick={list.retry}>Try again</Button>}
        />
      ) : list.isLoading ? (
        <SkeletonRegion label="Loading booths">
          {skeletonCards(6)}
        </SkeletonRegion>
      ) : list.booths.length === 0 ? (
        <EmptyState
          icon={MapPinOff}
          title="No booths match"
          message="Try another filter or search."
          action={list.isFiltered && <Button variant="outline" onClick={list.clear}>Clear filters</Button>}
        />
      ) : (
        <>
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
                  onHold={b.on_hold_tasks}
                  overdue={b.overdue_tasks}
                  health={b.health}
                />
              </motion.li>
            ))}
          </motion.ul>
          {list.isFetchingNextPage && <SkeletonRegion label="Loading more booths">{skeletonCards(3)}</SkeletonRegion>}
          {list.error && <div role="alert" className="flex items-center gap-3 text-sm text-danger">{list.error}<Button variant="outline" onClick={list.retry}>Retry</Button></div>}
          {list.hasNextPage && !list.error && <div ref={sentinel} className="h-px" aria-hidden="true" />}
        </>
      )}
    </div>
  );
}
