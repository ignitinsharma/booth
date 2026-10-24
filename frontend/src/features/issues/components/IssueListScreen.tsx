"use client";
import { motion } from "motion/react";
import { CircleCheck, CloudOff } from "lucide-react";
import { PageHeader } from "@/components/layout/PageHeader";
import { EmptyState } from "@/components/shared/EmptyState";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { PageTabs } from "@/components/ui/page-tabs";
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
        <PageTabs className="xl:shrink-0" label="Filter issues" items={list.filters} value={list.filter} onChange={list.setFilter} />
        <SearchInput value={list.query} onChange={list.setQuery} placeholder="Text, #id, booth or person" expandFrom="lg" />
      </div>

      {list.ackError && <p role="alert" className="text-sm text-danger">{list.ackError}</p>}

      {list.error ? (
        <EmptyState
          icon={CloudOff}
          title="Couldn't load issues"
          message={list.error}
          action={<Button variant="outline" onClick={list.retry}>Try again</Button>}
        />
      ) : list.isLoading ? (
        <div aria-busy aria-label="Loading issues" className="grid grid-cols-1 gap-4 lg:grid-cols-2">
          {Array.from({ length: 4 }, (_, i) => (
            <Card key={i} aria-hidden="true" className="gap-3 px-5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <Skeleton className="h-4 w-48 max-w-full" />
                <div className="flex gap-1.5"><Skeleton className="h-5 w-14 rounded-full" /><Skeleton className="h-5 w-16 rounded-full" /></div>
              </div>
              <div className="flex flex-col gap-2"><Skeleton className="h-4 w-full" /><Skeleton className="h-4 w-4/5" /></div>
              <Skeleton className="h-3 w-40 max-w-full" />
              <div className="flex items-center gap-2"><Skeleton className="h-8 w-24" /><Skeleton className="h-8 w-28" /><Skeleton className="ml-auto h-8 w-16" /></div>
            </Card>
          ))}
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
                createTaskIssueId={i.isActive && list.canCreateTask && !i.follow_up_task_id ? i.id : undefined}
              />
            </motion.li>
          ))}
        </motion.ul>
      )}
    </div>
  );
}
