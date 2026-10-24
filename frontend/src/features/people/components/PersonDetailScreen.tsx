"use client";
import Link from "next/link";
import { CircleCheck, ClipboardList, CloudOff, History, MapPin, MessageSquare, UserX, Users } from "lucide-react";
import { Breadcrumbs } from "@/components/layout/Breadcrumbs";
import { PageHeader } from "@/components/layout/PageHeader";
import { ActivityList } from "@/components/shared/ActivityList";
import { ConfirmButton } from "@/components/shared/ConfirmButton";
import { EmptyState } from "@/components/shared/EmptyState";
import { ListCard } from "@/components/shared/ListCard";
import { StatTile } from "@/components/shared/StatTile";
import { SkeletonCard, StatTileSkeleton } from "@/components/shared/LoadingSkeletons";
import { Button } from "@/components/ui/button";
import { NewMessageButton } from "@/features/messages/components/NewMessageButton";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { usePersonDetail } from "../hooks/usePersonDetail";
import { PersonBooths } from "./PersonBooths";
import { TempPasswordDialog } from "@/components/shared/TempPasswordDialog";
import { Lozenge } from "@/components/ui/lozenge";
import { useStaffTaskModal } from "@/features/tasks/hooks/useStaffTaskModal";

export function PersonDetailScreen() {
  const { openTask, warmTask } = useStaffTaskModal();
  const d = usePersonDetail();
  const p = d.person;

  const back = <Breadcrumbs />;

  if (d.notFound) {
    return (
      <div className="flex flex-col gap-4">
        {back}
        <EmptyState icon={UserX} title="Person not found" message="They may not exist, or they work outside your area." />
      </div>
    );
  }
  if (d.error) {
    return (
      <EmptyState
        icon={CloudOff}
        title="Couldn't load this person"
        message={d.error}
        action={<Button variant="outline" onClick={d.retry}>Try again</Button>}
      />
    );
  }
  if (d.isLoading || !p) {
    return (
      <div aria-busy="true" aria-label="Loading person" className="flex flex-col gap-6">
        {back}
        <div aria-hidden="true" className="flex flex-col gap-3">
          <Skeleton className="h-3 w-24" />
          <div className="flex items-center gap-3">
            <Skeleton className="h-8 w-48 max-w-full" />
            <Skeleton className="h-5 w-14 rounded-full" />
          </div>
        </div>
        <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
          {[0, 1, 2, 3].map((i) => <StatTileSkeleton key={i} />)}
        </div>
        <div className="grid grid-cols-1 items-start gap-4 lg:grid-cols-2">
          <div className="flex flex-col gap-4">
            <SkeletonCard contentClassName="flex flex-col gap-4">
              {[0, 1, 2].map((i) => (
                <div key={i} className="flex items-center gap-3">
                  <Skeleton className="size-8 shrink-0 rounded-full" />
                  <div className="flex flex-col gap-2">
                    <Skeleton className="h-4 w-32" />
                    <Skeleton className="h-3 w-20" />
                  </div>
                </div>
              ))}
            </SkeletonCard>
            <SkeletonCard contentClassName="flex flex-col gap-4">
              {[0, 1, 2].map((i) => <Skeleton key={i} className="h-4 w-3/4" />)}
            </SkeletonCard>
          </div>
          <div className="flex flex-col gap-4">
            <SkeletonCard contentClassName="flex flex-col gap-4">
              {[0, 1, 2].map((i) => (
                <div key={i} className="flex items-start gap-3">
                  <Skeleton className="size-6 shrink-0 rounded-full" />
                  <div className="flex flex-col gap-2">
                    <Skeleton className="h-4 w-40 max-w-full" />
                    <Skeleton className="h-3 w-24" />
                  </div>
                </div>
              ))}
            </SkeletonCard>
            {d.canManage && <SkeletonCard contentClassName="flex gap-3"><Skeleton className="h-9 w-32" /><Skeleton className="h-9 w-28" /></SkeletonCard>}
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-col gap-3">
        <PageHeader
          eyebrow={p.subtitle}
          title={
            <span className="flex flex-wrap items-center gap-3">
              {p.name}
              <Lozenge tone={p.is_active ? "success" : "neutral"}>{p.is_active ? "Active" : "Inactive"}</Lozenge>
            </span>
          }
          actions={
            <>
              <NewMessageButton variant="outline" context={{ to: "person", personId: p.id }}>
                <MessageSquare /> Message
              </NewMessageButton>
              {d.canManage && (
                <Button nativeButton={false} render={<Link href={`/assign?person=${p.id}`} />}>
                  <MapPin /> Edit booths
                </Button>
              )}
            </>
          }
        />
      </div>

      {d.actionError && <p role="alert" className="text-sm text-danger">{d.actionError}</p>}

      <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        <StatTile label="Booths covered" value={p.stats.booths} icon={Users} />
        <StatTile label="Tasks assigned" value={p.stats.tasks} icon={ClipboardList} />
        <StatTile label="Completed" value={p.stats.done} icon={CircleCheck} />
        <StatTile label="Recent actions" value={p.stats.actions} icon={History} />
      </div>

      <div className="grid grid-cols-1 items-start gap-4 lg:grid-cols-2">
        <div className="flex flex-col gap-4">
          <PersonBooths
            personName={p.name}
            booths={p.booths}
            canManage={d.canManage}
            busy={d.busy}
            onMakeContact={d.makeContact}
            onRemove={d.removeBooth}
          />
          <section className="flex flex-col gap-2">
            <h2 className="px-1 text-sm font-medium text-text-subtle">Assigned tasks</h2>
            <ListCard rows={p.taskRows.map(({ taskId, ...row }) => ({ ...row,
              onClick: (event: React.MouseEvent<HTMLButtonElement>) => openTask(taskId, event.currentTarget),
              onPointerEnter: () => warmTask(taskId), onFocus: () => warmTask(taskId),
            }))} empty="No tasks assigned yet." />
          </section>
        </div>

        <div className="flex flex-col gap-4">
          <Card>
            <CardHeader>
              <CardTitle>Recent activity</CardTitle>
            </CardHeader>
            <CardContent>
              <ActivityList items={p.feed} />
            </CardContent>
          </Card>

          {d.canManage && (
            <Card size="sm">
              <CardHeader>
                <CardTitle>Account</CardTitle>
              </CardHeader>
              <CardContent className="flex flex-wrap gap-2">
                <ConfirmButton
                  title={`Reset ${p.name}'s password?`}
                  description="A new temporary password is created and their current one stops working."
                  confirmLabel="Reset password"
                  onConfirm={d.resetPassword}
                  disabled={d.busy}
                  size="default"
                >
                  Reset password
                </ConfirmButton>
                <ConfirmButton
                  title={`${p.is_active ? "Deactivate" : "Reactivate"} ${p.name}?`}
                  description={p.is_active ? "They are signed out and can't sign in until reactivated." : "They can sign in again."}
                  confirmLabel={p.is_active ? "Deactivate" : "Reactivate"}
                  destructive={p.is_active}
                  onConfirm={d.toggleActive}
                  disabled={d.busy}
                  size="default"
                  variant="ghost"
                >
                  {p.is_active ? "Deactivate" : "Reactivate"}
                </ConfirmButton>
              </CardContent>
            </Card>
          )}
        </div>
      </div>

      <TempPasswordDialog
        personName={p.name}
        password={d.tempPassword}
        copied={d.copied}
        onCopy={d.copyTempPassword}
        onClose={d.closeTempPassword}
      />
    </div>
  );
}
