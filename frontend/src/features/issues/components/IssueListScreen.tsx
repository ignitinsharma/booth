"use client";
import { motion } from "motion/react";
import { CircleCheck, CloudOff } from "lucide-react";
import { PageHeader } from "@/components/layout/PageHeader";
import { EmptyState } from "@/components/shared/EmptyState";
import { Button } from "@/components/ui/button";
import { PillTabs } from "@/components/ui/pill-tabs";
import { SearchInput } from "@/components/ui/search-input";
import { Skeleton } from "@/components/ui/skeleton";
import { fadeUp, stagger } from "@/lib/motion";
import { useIssueList } from "../hooks/useIssueList";
import { IssueCard } from "./IssueCard";

export function IssueListScreen() {
  const list = useIssueList();

  return (
    <div className="flex flex-col gap-6">
      <PageHeader eyebrow={list.subtitle || " "} title="Issues" />

      <div className="flex flex-col gap-3 xl:flex-row xl:items-center xl:justify-between">
        <PillTabs className="xl:shrink-0" label="Filter issues" items={list.filters} value={list.filter} onChange={list.setFilter} />
        <SearchInput value={list.query} onChange={list.setQuery} placeholder="Text, #id, booth or person" expandFrom="lg" />
      </div>

      {list.ackError && <p role="alert" className="text-sm text-data-red">{list.ackError}</p>}

      {list.error ? (
        <EmptyState
          icon={CloudOff}
          title="Couldn't load issues"
          message={list.error}
          action={<Button variant="outline" onClick={list.retry}>Try again</Button>}
        />
      ) : list.isLoading ? (
        <div aria-busy aria-label="Loading issues" className="grid grid-cols-1 gap-4 lg:grid-cols-2">
          {Array.from({ length: 4 }, (_, i) => <Skeleton key={i} className="h-44 rounded-card" />)}
        </div>
      ) : list.issues.length === 0 ? (
        <EmptyState
          icon={CircleCheck}
          title={list.emptyMessage}
          message={list.isFiltered ? "Try another filter or search." : undefined}
          action={list.isFiltered && <Button variant="outline" onClick={list.clear}>Clear filters</Button>}
        />
      ) : (
        <motion.ul variants={stagger} initial="hidden" animate="show" className="grid grid-cols-1 items-start gap-4 lg:grid-cols-2">
          {list.issues.map((i) => (
            <motion.li key={i.id} variants={fadeUp}>
              <IssueCard
                id={i.id}
                booth={i.booth}
                kindLabel={i.kindLabel}
                text={i.text}
                reportedBy={i.reported_by}
                when={i.when}
                hasPhoto={i.has_photo}
                hasVoice={i.has_voice}
                blockingTaskId={i.blocking_task_id}
                status={i.statusInfo}
                priority={i.priorityChip}
                onAcknowledge={i.status === "open" && list.canResolve ? () => list.acknowledge(i.id) : undefined}
                acknowledging={list.acknowledging === i.id}
                createTaskHref={i.isActive && list.canCreateTask && !i.follow_up_task_id ? `/tasks/new?issue=${i.id}` : undefined}
              />
            </motion.li>
          ))}
        </motion.ul>
      )}
    </div>
  );
}
