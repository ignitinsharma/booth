"use client";
import Link from "next/link";
import { CalendarClock, ChevronDown, CircleCheck, ClipboardX, CloudOff, Play, RotateCcw } from "lucide-react";
import { PageHeader } from "@/components/layout/PageHeader";
import { Breadcrumbs } from "@/components/layout/Breadcrumbs";
import { EmptyState } from "@/components/shared/EmptyState";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { SkeletonDetail } from "@/components/skeleton/SkeletonDetail";
import { SkeletonRegion } from "@/components/skeleton/SkeletonRegion";
import { Textarea } from "@/components/ui/textarea";
import { cn } from "@/lib/utils";
import { EXTEND_OPTIONS, type useTaskDetail } from "../hooks/useTaskDetail";
import { TaskHistory } from "./TaskHistory";
import { Lozenge } from "@/components/ui/lozenge";
import { FieldTaskContent } from "@/features/field/components/FieldTaskContent";
import type { useFieldTask } from "@/features/field/hooks/useFieldTask";

/** The task detail body, shared by the full page and the modal. `back` is page-only chrome. */
export function TaskDetailContent({ d, back, workflow }: { d: ReturnType<typeof useTaskDetail>; back?: React.ReactNode; workflow?: ReturnType<typeof useFieldTask> }) {
  const t = d.task;
  if (d.notFound) {
    return (
      <div className="flex flex-col gap-4">
        {back}
        <EmptyState icon={ClipboardX} title="Task not found" message="It may not exist, or it's in a booth outside your area." />
      </div>
    );
  }
  if (d.error) {
    return (
      <EmptyState icon={CloudOff} title="Couldn't load this task" message={d.error} action={<Button variant="outline" onClick={d.retry}>Try again</Button>} />
    );
  }
  if (d.isLoading || !t) {
    return (
      <SkeletonRegion label="Loading task" className="flex flex-col gap-6">
        {back}
        <PageHeader title="Task" description="Loading task details" />
        <SkeletonDetail cards={2} rows={5} />
      </SkeletonRegion>
    );
  }

  const reassignCard = d.canManage && (
    <Card size="sm">
      <CardHeader>
        <CardTitle>Reassign</CardTitle>
      </CardHeader>
      <CardContent>
        {d.personItems.length === 0 ? (
          <p className="text-sm text-text-subtle">Nobody is assigned to this booth.</p>
        ) : (
          <div className="flex flex-col gap-2 sm:flex-row">
            <Select items={d.personItems} value={d.assigneeChoice} onValueChange={(v) => d.setReassignTo(v as string | null)}>
              <SelectTrigger aria-label="Reassign to" className="w-full sm:flex-1">
                <SelectValue placeholder="Choose a person" />
              </SelectTrigger>
              <SelectContent>
                {d.personItems.map((o) => (
                  <SelectItem key={o.value} value={o.value}>
                    {o.label}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            <Button variant="outline" size={workflow ? "default" : "lg"} onClick={d.reassign} disabled={!d.canReassign}>
              Reassign
            </Button>
          </div>
        )}
      </CardContent>
    </Card>
  );
  const historyCard = (
    <Card>
      <CardHeader>
        <CardTitle>History</CardTitle>
      </CardHeader>
      <CardContent className="flex flex-col gap-6">
        <TaskHistory events={t.events} />
        <form onSubmit={d.addNote} className="flex flex-col gap-2 border-t border-border/60 pt-4">
          <Textarea value={d.note} onChange={(e) => d.setNote(e.target.value)} placeholder="Add a note…" aria-label="Add a note" className="min-h-20" />
          <Button type="submit" variant="outline" disabled={!d.canAddNote} className="self-end">
            Add note
          </Button>
        </form>
      </CardContent>
    </Card>
  );
  const title = (
    <span className="flex flex-wrap items-center gap-3">
      {t.title}
      <Lozenge tone={t.statusInfo.tone}>{t.statusInfo.label}</Lozenge>
      {t.priorityChip && <Lozenge tone={t.priorityChip.tone}>{t.priorityChip.label}</Lozenge>}
    </span>
  );
  const eyebrow = `#${t.id} · Booth ${t.booth_number}${t.created_by ? ` · created by ${t.created_by}` : ""}`;
  const extendAction = (
    <DropdownMenu>
      <DropdownMenuTrigger render={<Button variant="outline" size={workflow ? "sm" : undefined} className={workflow ? "max-md:h-10" : undefined} disabled={d.busy} />}>
        <CalendarClock /> Extend <ChevronDown />
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="w-40">
        {EXTEND_OPTIONS.map((o) => (
          <DropdownMenuItem key={o.hours} onClick={() => d.extend(o.hours)}>
            + {o.label}
          </DropdownMenuItem>
        ))}
      </DropdownMenuContent>
    </DropdownMenu>
  );
  const statusAction = t.isDone ? (
    <Button variant="outline" onClick={d.reopen} disabled={d.busy}>
      <RotateCcw /> Reopen
    </Button>
  ) : d.isAdmin ? null : t.isOnHold ? (
    <Button onClick={d.resume} disabled={d.busy}>
      <Play /> Resume task
    </Button>
  ) : (
    <Button onClick={d.complete} disabled={d.busy}>
      <CircleCheck /> Mark complete
    </Button>
  );

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-col gap-3">
        {workflow ? (
          <div>
            <Breadcrumbs />
            <div className="flex flex-col gap-3 md:flex-row md:items-start md:justify-between">
              <div className="min-w-0 flex-1">
                <h1 className="text-2xl leading-snug font-bold tracking-tight text-text md:text-[28px]">{title}</h1>
                <div className="mt-1 text-sm leading-relaxed text-text-subtle">{eyebrow}</div>
              </div>
              {d.canManage && (
                <div className="flex shrink-0 flex-col items-start gap-2 md:items-end">
                  <div className="flex items-center gap-2">
                    <FieldTaskContent f={workflow} section="start" />
                    {extendAction}
                    {statusAction}
                  </div>
                  <FieldTaskContent f={workflow} section="blocking" />
                </div>
              )}
            </div>
          </div>
        ) : (
          <PageHeader
            eyebrow={eyebrow}
            title={title}
            actions={d.canManage && <>{extendAction}{statusAction}</>}
          />
        )}
      </div>

      {d.actionError && <p role="alert" className="text-sm text-danger">{d.actionError}</p>}

      <div className="grid grid-cols-1 items-start gap-4 lg:grid-cols-2">
        <div className="flex flex-col gap-4">
          <Card>
            <CardHeader>
              <CardTitle>Details</CardTitle>
            </CardHeader>
            <CardContent className="flex flex-col gap-4">
              <dl className="divide-y divide-border/60">
                {t.details.map((row) => (
                  <div key={row.label} className="flex items-center justify-between gap-4 py-2.5 text-sm">
                    <dt className="text-text-subtle">{row.label}</dt>
                    <dd className={cn("text-right text-text", row.alert && "text-danger")}>
                      {row.href ? (
                        <Link href={row.href} className="hover:underline">
                          {row.value}
                        </Link>
                      ) : (
                        row.value
                      )}
                    </dd>
                  </div>
                ))}
              </dl>
              <div>
                <p className="mb-1 text-sm text-text-subtle">Instructions</p>
                <p className="text-sm whitespace-pre-wrap text-text">{t.instructions || "—"}</p>
              </div>
            </CardContent>
          </Card>

          {workflow ? historyCard : reassignCard}
        </div>

        {workflow ? (
          <div className="flex flex-col gap-4">
            {workflow.isOpen && <FieldTaskContent f={workflow} section="body" />}
            {reassignCard}
          </div>
        ) : historyCard}
      </div>
    </div>
  );
}
