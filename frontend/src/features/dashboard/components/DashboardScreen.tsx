"use client";
import { ClipboardPlus, CloudOff, UserPlus } from "lucide-react";
import { PageHeader } from "@/components/layout/PageHeader";
import { EmptyState } from "@/components/shared/EmptyState";
import { Button } from "@/components/ui/button";
import { CreateTaskButton } from "@/features/tasks/components/CreateTaskButton";
import { useDashboard } from "../hooks/useDashboard";
import { DashboardSkeleton } from "./DashboardSkeleton";
import { GADGET_GRID } from "@/components/shared/Gadget";
import { DailySummaryGadget } from "./DailySummaryGadget";
import { BoothMapGadget } from "./BoothMapGadget";
import { OverviewGadget } from "./Gadgets";
import { BoardSection } from "./board/BoardSection";
import { useAssignStore } from "@/features/assign/store";

/** Jira-style dashboard: gadgets on a 12-column grid (DESIGN.md §3, §7). */
export function DashboardScreen() {
  const d = useDashboard();

  if (d.error && !d.boothMap) {
    return (
      <div className="flex flex-col gap-6">
        <PageHeader title="Dashboard" description="Your campaign at a glance" />
        <EmptyState icon={CloudOff} title="Couldn't load the dashboard" message={d.error} action={<Button variant="outline" onClick={d.retry}>Try again</Button>} />
      </div>
    );
  }
  if (d.isLoading || !d.boothMap) {
    return (
      <div className="flex flex-col gap-6">
        <PageHeader title="Dashboard" description="Your campaign at a glance" />
        <DashboardSkeleton summaryEnabled={d.summaryEnabled} />
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-6">
      <PageHeader
        eyebrow={d.subtitle}
        title={d.title}
        actions={
          <>
            {d.canAssignTask && (
              <CreateTaskButton variant="outline">
                <ClipboardPlus /> Assign task
              </CreateTaskButton>
            )}
            {d.canAssignPeople && (
              <Button onClick={() => useAssignStore.getState().open()}>
                <UserPlus /> Assign person
              </Button>
            )}
          </>
        }
      />

      <div className={GADGET_GRID}>
        <OverviewGadget items={d.overview} className={d.summaryEnabled ? undefined : "xl:col-span-12"} />
        {d.summaryEnabled && <DailySummaryGadget />}
        {d.boothMap && <BoothMapGadget {...d.boothMap} />}
        <BoardSection taskBoardReady={d.taskBoardReady} />
      </div>
    </div>
  );
}
