"use client";
import Link from "next/link";
import { ArrowLeft, CalendarClock, ChevronDown, CircleCheck, ClipboardX, CloudOff, RotateCcw } from "lucide-react";
import { PageHeader } from "@/components/layout/PageHeader";
import { EmptyState } from "@/components/shared/EmptyState";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Skeleton } from "@/components/ui/skeleton";
import { Textarea } from "@/components/ui/textarea";
import { cn } from "@/lib/utils";
import { EXTEND_OPTIONS, useTaskDetail } from "../hooks/useTaskDetail";
import { TaskHistory } from "./TaskHistory";

export function TaskDetailScreen() {
  const d = useTaskDetail();
  const t = d.task;

  const back = (
    <Link href="/tasks" className="inline-flex w-fit items-center gap-1.5 rounded-pill text-sm text-ink-muted hover:text-ink">
      <ArrowLeft size={16} strokeWidth={1.75} /> Tasks
    </Link>
  );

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
      <div aria-busy aria-label="Loading task" className="flex flex-col gap-6">
        <Skeleton className="h-4 w-20 rounded-pill" />
        <Skeleton className="h-16 w-96 max-w-full rounded-item" />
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
          eyebrow={`#${t.id} · Booth ${t.booth_number}${t.created_by ? ` · created by ${t.created_by}` : ""}`}
          title={
            <span className="flex flex-wrap items-center gap-3">
              {t.title}
              <span className="flex items-center gap-1.5 rounded-pill bg-surface px-3 py-1 text-sm font-medium tracking-normal text-ink">
                <span className="size-2 rounded-pill" style={{ background: t.statusInfo.color }} aria-hidden />
                {t.statusInfo.label}
              </span>
              {t.priorityChip && (
                <span className={cn("rounded-pill px-3 py-1 text-sm font-medium tracking-normal", t.priorityChip.className)}>
                  {t.priorityChip.label}
                </span>
              )}
            </span>
          }
          actions={
            d.canManage && (
              <>
                <DropdownMenu>
                  <DropdownMenuTrigger render={<Button variant="outline" disabled={d.busy} />}>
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
                {t.isDone ? (
                  <Button variant="outline" onClick={d.reopen} disabled={d.busy}>
                    <RotateCcw /> Reopen
                  </Button>
                ) : (
                  <Button onClick={d.complete} disabled={d.busy}>
                    <CircleCheck /> Mark complete
                  </Button>
                )}
              </>
            )
          }
        />
      </div>

      {d.actionError && <p role="alert" className="text-sm text-data-red">{d.actionError}</p>}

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
                    <dt className="text-ink-muted">{row.label}</dt>
                    <dd className={cn("text-right text-ink", row.alert && "text-data-red")}>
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
                <p className="mb-1 text-sm text-ink-muted">Instructions</p>
                <p className="text-sm whitespace-pre-wrap text-ink">{t.instructions || "—"}</p>
              </div>
            </CardContent>
          </Card>

          {d.canManage && (
            <Card size="sm">
              <CardHeader>
                <CardTitle>Reassign</CardTitle>
              </CardHeader>
              <CardContent>
                {d.personItems.length === 0 ? (
                  <p className="text-sm text-ink-muted">Nobody is assigned to this booth.</p>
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
                    <Button variant="outline" size="lg" onClick={d.reassign} disabled={!d.canReassign}>
                      Reassign
                    </Button>
                  </div>
                )}
              </CardContent>
            </Card>
          )}
        </div>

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
      </div>
    </div>
  );
}
