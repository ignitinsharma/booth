"use client";
import { motion } from "motion/react";
import { CircleCheck, CloudOff } from "lucide-react";
import { PageHeader } from "@/components/layout/PageHeader";
import { EmptyState } from "@/components/shared/EmptyState";
import { Button } from "@/components/ui/button";
import { PageTabs } from "@/components/ui/page-tabs";
import { SearchInput } from "@/components/ui/search-input";
import { SkeletonCard } from "@/components/skeleton/SkeletonCard";
import { SkeletonCardGrid } from "@/components/skeleton/SkeletonCardGrid";
import { SkeletonLine } from "@/components/skeleton/SkeletonLine";
import { SkeletonPill } from "@/components/skeleton/SkeletonPill";
import { SkeletonRegion } from "@/components/skeleton/SkeletonRegion";
import { fadeUp, stagger } from "@/lib/motion";
import { useMe } from "@/features/auth/hooks/useMe";
import { ReportIssueButton } from "@/features/field/components/ReportIssueButton";
import { useIssueList } from "../hooks/useIssueList";
import { CreateIssueButton } from "./CreateIssueButton";
import { IssueCard } from "./IssueCard";

export function IssueListScreen({ mode = "staff" }: { mode?: "staff" | "field" }) {
  const list = useIssueList();
  const { me, can } = useMe();

  return (
    <div className="flex flex-col gap-6">
      <PageHeader eyebrow={list.subtitle} title="Issues" actions={can("report_issue") ? me?.role === "field"
        ? <ReportIssueButton>Report issue</ReportIssueButton>
        : <CreateIssueButton>New issue</CreateIssueButton> : undefined} />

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
        <SkeletonRegion label="Loading issues">
          <SkeletonCardGrid count={4} columns="grid-cols-1 items-start gap-4 lg:grid-cols-2">
            {() => (
              <SkeletonCard className="gap-3 px-5">
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div className="flex min-w-0 flex-1 items-center gap-2">
                    <SkeletonLine className="size-2 shrink-0 rounded-full" />
                    <SkeletonLine className="h-4 w-48 max-w-full" />
                  </div>
                  <div className="flex shrink-0 gap-1.5">
                    <SkeletonPill />
                    <SkeletonPill />
                  </div>
                </div>
                <div className="flex flex-col gap-2">
                  <SkeletonLine className="h-3.5 w-full" />
                  <SkeletonLine className="h-3.5 w-5/6" />
                  <SkeletonLine className="h-3.5 w-2/3" />
                </div>
                <SkeletonLine className="h-3 w-48 max-w-full" />
                <div className="flex flex-wrap gap-2">
                  <SkeletonPill className="h-8 w-28" />
                  <SkeletonPill className="h-8 w-24" />
                  <SkeletonPill className="ml-auto h-8 w-20" />
                </div>
              </SkeletonCard>
            )}
          </SkeletonCardGrid>
        </SkeletonRegion>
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
                href={mode === "field" ? `/user/issues/${i.id}` : `/issues/${i.id}`}
                booth={i.booth}
                kindLabel={i.kindLabel}
                text={i.text}
                reportedBy={i.reported_by}
                when={i.when}
                hasPhoto={i.has_photo}
                hasVoice={i.has_voice}
                blockingTaskId={mode === "staff" ? i.blocking_task_id : null}
                status={i.statusInfo}
                priority={i.priorityChip}
                onAcknowledge={i.status === "open" && list.canResolve ? () => list.acknowledge(i.id) : undefined}
                acknowledging={list.acknowledging === i.id}
                createTaskIssueId={mode === "staff" && i.isActive && list.canCreateTask && !i.follow_up_task_id ? i.id : undefined}
              />
            </motion.li>
          ))}
        </motion.ul>
      )}
    </div>
  );
}
