"use client";
import { ClipboardPlus, ClipboardX, CloudOff } from "lucide-react";
import { PageHeader } from "@/components/layout/PageHeader";
import { EmptyState } from "@/components/shared/EmptyState";
import { Button } from "@/components/ui/button";
import { CreateTaskButton } from "./CreateTaskButton";
import { Card, CardContent } from "@/components/ui/card";
import { PageTabs } from "@/components/ui/page-tabs";
import { SearchInput } from "@/components/ui/search-input";
import { SkeletonCircle } from "@/components/skeleton/SkeletonCircle";
import { SkeletonLine } from "@/components/skeleton/SkeletonLine";
import { SkeletonRegion } from "@/components/skeleton/SkeletonRegion";
import { SkeletonTable } from "@/components/skeleton/SkeletonTable";
import { useTaskList } from "../hooks/useTaskList";
import { TASK_COLUMNS, TaskRow } from "./TaskRow";

export function TaskListScreen() {
  const list = useTaskList();

  return (
    <div className="flex flex-col gap-6">
      <PageHeader
        eyebrow={list.subtitle || " "}
        title="Tasks"
        actions={
          list.canCreate && (
            <CreateTaskButton>
              <ClipboardPlus /> Create task
            </CreateTaskButton>
          )
        }
      />

      <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
        <PageTabs className="lg:shrink-0" label="Filter tasks" items={list.filters} value={list.filter} onChange={list.setFilter} />
        <SearchInput value={list.query} onChange={list.setQuery} placeholder="Task, #id, booth or person" expandFrom="lg" />
      </div>

      {list.error ? (
        <EmptyState
          icon={CloudOff}
          title="Couldn't load tasks"
          message={list.error}
          action={<Button variant="outline" onClick={list.retry}>Try again</Button>}
        />
      ) : list.isLoading ? (
        <SkeletonRegion label="Loading tasks">
          <SkeletonTable
            columns={TASK_COLUMNS}
            rows={8}
            stats={5}
            rowClassName="flex flex-col gap-2"
            header={
              <div className={`hidden px-3 pb-2 ${TASK_COLUMNS}`}>
                <div className="pl-5"><SkeletonLine className="h-3 w-12" /></div>
                <SkeletonLine className="h-3 w-10" />
                <SkeletonLine className="h-3 w-16" />
                <SkeletonLine className="h-3 w-12" />
                <SkeletonLine className="h-3 w-10" />
                <SkeletonLine className="h-3 w-12" />
                <span />
              </div>
            }
            first={
              <span className="flex min-w-0 items-center gap-3">
                <SkeletonCircle className="size-2" />
                <SkeletonLine className="h-4 w-48 max-w-full" />
              </span>
            }
          />
        </SkeletonRegion>
      ) : list.tasks.length === 0 ? (
        <EmptyState
          icon={ClipboardX}
          title="No tasks here"
          message={list.isFiltered ? "Try another filter or search." : "Tasks you create for your booths show up here."}
          action={list.isFiltered && <Button variant="outline" onClick={list.clear}>Clear filters</Button>}
        />
      ) : (
        <Card size="sm">
          <CardContent className="px-2">
            <div className={`hidden px-3 pb-2 text-xs font-medium text-text-subtlest ${TASK_COLUMNS}`} aria-hidden>
              <span className="pl-5">Task</span>
              <span>Booth</span>
              <span>Assigned to</span>
              <span>Priority</span>
              <span>Due</span>
              <span>Status</span>
              <span />
            </div>
            <ul className="flex flex-col">
              {list.tasks.map((t) => (
                <TaskRow
                  key={t.id}
                  id={t.id}
                  title={t.title}
                  booth={t.booth}
                  assignee={t.assignee}
                  due={t.due}
                  overdue={t.overdue}
                  status={t.statusInfo}
                  priority={t.priorityChip}
                />
              ))}
            </ul>
          </CardContent>
        </Card>
      )}
    </div>
  );
}
