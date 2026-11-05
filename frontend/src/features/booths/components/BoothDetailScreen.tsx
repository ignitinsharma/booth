"use client";
import { CircleAlert, ClipboardPlus, CloudOff, MapPinOff, MessageSquare, UserPlus } from "lucide-react";
import { Breadcrumbs } from "@/components/layout/Breadcrumbs";
import { PageHeader } from "@/components/layout/PageHeader";
import { ActivityList } from "@/components/shared/ActivityList";
import { EmptyState } from "@/components/shared/EmptyState";
import { ListCard } from "@/components/shared/ListCard";
import { Button } from "@/components/ui/button";
import { CreateTaskButton } from "@/features/tasks/components/CreateTaskButton";
import { CreateIssueButton } from "@/features/issues/components/CreateIssueButton";
import { Card, CardContent } from "@/components/ui/card";
import { PageTabs } from "@/components/ui/page-tabs";
import { SkeletonDetail } from "@/components/skeleton/SkeletonDetail";
import { SkeletonPill } from "@/components/skeleton/SkeletonPill";
import { SkeletonRegion } from "@/components/skeleton/SkeletonRegion";
import { useBoothDetail } from "../hooks/useBoothDetail";
import { BoothOverview } from "./BoothOverview";
import { Lozenge } from "@/components/ui/lozenge";
import { useStaffTaskModal } from "@/features/tasks/hooks/useStaffTaskModal";
import { useAssignStore } from "@/features/assign/store";

export function BoothDetailScreen() {
  const { openTask, warmTask } = useStaffTaskModal();
  const d = useBoothDetail();
  const b = d.booth;

  const back = <Breadcrumbs />;

  if (d.notFound) {
    return (
      <div className="flex flex-col gap-4">
        {back}
        <EmptyState icon={MapPinOff} title="Booth not found" message="It may not exist, or it's outside your area." />
      </div>
    );
  }
  if (d.error) {
    return (
      <EmptyState
        icon={CloudOff}
        title="Couldn't load this booth"
        message={d.error}
        action={<Button variant="outline" onClick={d.retry}>Try again</Button>}
      />
    );
  }
  if (d.isLoading || !b) {
    return (
      <SkeletonRegion label="Loading booth" className="flex flex-col gap-6">
        <PageHeader title="Booth" description="Loading booth details" />
        <div className="flex gap-2">
          <SkeletonPill className="w-20" />
          <SkeletonPill className="w-20" />
          <SkeletonPill className="w-20" />
          <SkeletonPill className="w-20" />
        </div>
        <SkeletonDetail cards={2} rows={5} />
      </SkeletonRegion>
    );
  }

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-col gap-3">
        <PageHeader
          eyebrow={b.subtitle}
          title={
            <span className="flex flex-wrap items-center gap-3">
              Booth {b.number}
              <Lozenge tone={b.health.tone}>{b.health.label}</Lozenge>
            </span>
          }
          actions={
            <>
              <Button variant="outline" onClick={d.openMessage} disabled={d.openingMessage}>
                <MessageSquare /> Message team
              </Button>
              <CreateIssueButton boothId={b.id} variant="outline">
                <CircleAlert /> Report issue
              </CreateIssueButton>
              {d.canAssignTask && (
                <CreateTaskButton context={{ boothId: b.id }}>
                  <ClipboardPlus /> Assign task
                </CreateTaskButton>
              )}
            </>
          }
        />
      </div>

      <PageTabs label="Booth sections" items={d.tabs} value={d.tab} onChange={d.setTab} />

      {d.tab === "overview" && <BoothOverview summary={b.summary} score={b.score} scoreParts={b.scoreParts} />}

      {d.tab === "people" && (
        <ListCard
          rows={b.peopleRows}
          empty={
            <>
              <p className="font-medium text-danger">Nobody is assigned to this booth</p>
              <p>{b.electors.toLocaleString("en-IN")} electors with no one accountable for them.</p>
            </>
          }
          footer={
            d.canAssignPeople && (
              <Button variant="outline" onClick={() => useAssignStore.getState().open({ initialBoothIds: [b.id] })}>
                <UserPlus /> Assign a person
              </Button>
            )
          }
        />
      )}

      {d.tab === "tasks" && (
        <ListCard
          rows={b.taskRows.map(({ taskId, ...row }) => ({ ...row,
            onClick: (event: React.MouseEvent<HTMLButtonElement>) => openTask(taskId, event.currentTarget),
            onPointerEnter: () => warmTask(taskId), onFocus: () => warmTask(taskId),
          }))}
          empty="No tasks for this booth yet."
          footer={
            d.canAssignTask && (
              <CreateTaskButton variant="outline" context={{ boothId: b.id }}>
                <ClipboardPlus /> Create task
              </CreateTaskButton>
            )
          }
        />
      )}

      {d.tab === "issues" && <ListCard rows={b.issueRows} empty="No issues reported for this booth." />}

      {d.tab === "activity" && (
        <Card>
          <CardContent>
            <ActivityList items={b.feed} showBooth={false} />
          </CardContent>
        </Card>
      )}
    </div>
  );
}
