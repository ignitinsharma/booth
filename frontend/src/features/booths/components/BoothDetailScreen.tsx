"use client";
import Link from "next/link";
import { ArrowLeft, ClipboardPlus, CloudOff, MapPinOff, MessageSquare, UserPlus } from "lucide-react";
import { PageHeader } from "@/components/layout/PageHeader";
import { ActivityList } from "@/components/shared/ActivityList";
import { EmptyState } from "@/components/shared/EmptyState";
import { ListCard } from "@/components/shared/ListCard";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { PillTabs } from "@/components/ui/pill-tabs";
import { Skeleton } from "@/components/ui/skeleton";
import { useBoothDetail } from "../hooks/useBoothDetail";
import { BoothOverview } from "./BoothOverview";

export function BoothDetailScreen() {
  const d = useBoothDetail();
  const b = d.booth;

  const back = (
    <Link href="/booths" className="inline-flex w-fit items-center gap-1.5 rounded-pill text-sm text-ink-muted hover:text-ink">
      <ArrowLeft size={16} strokeWidth={1.75} /> Booths
    </Link>
  );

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
      <div aria-busy aria-label="Loading booth" className="flex flex-col gap-6">
        <Skeleton className="h-4 w-20 rounded-pill" />
        <Skeleton className="h-16 w-80 rounded-item" />
        <Skeleton className="h-9 w-96 max-w-full rounded-pill" />
        <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
          <Skeleton className="h-80 rounded-card" />
          <Skeleton className="h-80 rounded-card" />
        </div>
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-col gap-3">
        {back}
        <PageHeader
          eyebrow={b.subtitle}
          title={
            <span className="flex flex-wrap items-center gap-3">
              Booth {b.number}
              <span className="flex items-center gap-1.5 rounded-pill bg-surface px-3 py-1 text-sm font-medium tracking-normal text-ink">
                <span className="size-2 rounded-pill" style={{ background: b.health.color }} aria-hidden />
                {b.health.label}
              </span>
            </span>
          }
          actions={
            <>
              <Button variant="outline" nativeButton={false} render={<Link href={`/messages/new?to=booth&booth=${b.id}`} />}>
                <MessageSquare /> Message team
              </Button>
              {d.canAssignTask && (
                <Button nativeButton={false} render={<Link href={`/tasks/new?booth=${b.id}`} />}>
                  <ClipboardPlus /> Assign task
                </Button>
              )}
            </>
          }
        />
      </div>

      <PillTabs label="Booth sections" items={d.tabs} value={d.tab} onChange={d.setTab} />

      {d.tab === "overview" && <BoothOverview summary={b.summary} score={b.score} scoreParts={b.scoreParts} />}

      {d.tab === "people" && (
        <ListCard
          rows={b.peopleRows}
          empty={
            <>
              <p className="font-medium text-data-red">Nobody is assigned to this booth</p>
              <p>{b.electors.toLocaleString("en-IN")} electors with no one accountable for them.</p>
            </>
          }
          footer={
            d.canAssignPeople && (
              <Button variant="outline" nativeButton={false} render={<Link href={`/assign?booth=${b.id}`} />}>
                <UserPlus /> Assign a person
              </Button>
            )
          }
        />
      )}

      {d.tab === "tasks" && (
        <ListCard
          rows={b.taskRows}
          empty="No tasks for this booth yet."
          footer={
            d.canAssignTask && (
              <Button variant="outline" nativeButton={false} render={<Link href={`/tasks/new?booth=${b.id}`} />}>
                <ClipboardPlus /> Create task
              </Button>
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
