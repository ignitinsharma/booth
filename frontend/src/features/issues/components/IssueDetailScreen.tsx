"use client";
import Link from "next/link";
import { ArrowUpRight, ClipboardPlus, CloudOff, SearchX } from "lucide-react";
import { Breadcrumbs } from "@/components/layout/Breadcrumbs";
import { EmptyState } from "@/components/shared/EmptyState";
import { SkeletonCard } from "@/components/shared/LoadingSkeletons";
import { MediaImage } from "@/components/shared/MediaImage";
import { Button } from "@/components/ui/button";
import { CreateTaskButton } from "@/features/tasks/components/CreateTaskButton";
import { TaskDetailLink } from "@/features/tasks/components/TaskDetailLink";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { useIssueDetail } from "../hooks/useIssueDetail";
import { IssueActions } from "./IssueActions";
import { Lozenge } from "@/components/ui/lozenge";

export function IssueDetailScreen() {
  const d = useIssueDetail();
  const i = d.issue;

  const back = <Breadcrumbs />;

  if (d.notFound) {
    return (
      <div className="flex flex-col gap-4">
        {back}
        <EmptyState icon={SearchX} title="Issue not found" message="It may not exist, or it's in a booth outside your area." />
      </div>
    );
  }
  if (d.error) {
    return <EmptyState icon={CloudOff} title="Couldn't load this issue" message={d.error} action={<Button variant="outline" onClick={d.retry}>Try again</Button>} />;
  }
  if (d.isLoading || !i) {
    return (
      <div aria-busy aria-label="Loading issue" className="flex flex-col gap-6">
        {back}
        <div aria-hidden="true" className="flex flex-col gap-3">
          <div className="flex flex-wrap items-center gap-2"><Skeleton className="h-4 w-44" /><Skeleton className="h-5 w-16 rounded-full" /></div>
          <Skeleton className="h-7 w-full max-w-2xl" />
          <Skeleton className="h-7 w-2/3 max-w-xl" />
          <Skeleton className="h-4 w-52 max-w-full" />
        </div>
        <div className="grid grid-cols-1 items-start gap-4 lg:grid-cols-2">
          <SkeletonCard contentClassName="flex flex-col gap-4">
            {Array.from({ length: 5 }, (_, index) => (
              <div key={index} className="flex items-center justify-between gap-4 border-b border-border/60 py-2.5">
                <Skeleton className="h-4 w-20" /><Skeleton className="h-4 w-24" />
              </div>
            ))}
          </SkeletonCard>
          {d.canResolve && <div className="flex flex-col gap-4">
            <SkeletonCard contentClassName="flex flex-col gap-3"><Skeleton className="h-20 w-full" /><Skeleton className="ml-auto h-9 w-28" /></SkeletonCard>
            <SkeletonCard contentClassName="flex flex-col gap-3"><Skeleton className="h-20 w-full" /><Skeleton className="ml-auto h-9 w-24" /></SkeletonCard>
          </div>}
        </div>
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-col gap-3">
        {back}
        <div className="flex flex-wrap items-center gap-2 text-sm text-text-subtle">
          <span className="size-2 rounded-full" style={{ background: i.statusInfo.color }} aria-hidden />
          <span className="font-medium text-text">#{i.id}</span> · Booth {i.booth_number} · {i.kindLabel}
          {i.priorityChip && <Lozenge tone={i.priorityChip.tone}>{i.priorityChip.label}</Lozenge>}
          <Lozenge tone={i.statusInfo.tone}>{i.statusInfo.label}</Lozenge>
        </div>
        <h1 className="max-w-3xl text-2xl font-semibold tracking-tight whitespace-pre-wrap text-text">“{i.text}”</h1>
        <div className="flex flex-wrap items-center gap-3">
          <p className="mr-auto text-sm text-text-subtle">
            Reported by {i.reported_by ?? "unknown"} · {i.reported}
          </p>
          {d.canResolve && i.status === "open" && (
            <Button variant="outline" onClick={d.acknowledge} disabled={d.busy}>
              Acknowledge
            </Button>
          )}
          {d.canCreateTask && i.isOpen && !i.follow_up_task && (
            <CreateTaskButton context={{ issueId: i.id }}>
              <ClipboardPlus /> Create task
            </CreateTaskButton>
          )}
        </div>
      </div>

      {d.actionError && <p role="alert" className="text-sm text-danger">{d.actionError}</p>}

      <div className="grid grid-cols-1 items-start gap-4 lg:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle>Details</CardTitle>
          </CardHeader>
          <CardContent className="flex flex-col gap-4">
            <dl className="divide-y divide-border/60">
              {i.details.map((row) => (
                <div key={row.label} className="flex items-center justify-between gap-4 py-2.5 text-sm">
                  <dt className="shrink-0 text-text-subtle">{row.label}</dt>
                  <dd className="truncate text-right text-text">
                    {"taskId" in row && typeof row.taskId === "number" ? (
                      <TaskDetailLink id={row.taskId} className="hover:underline">{row.value}</TaskDetailLink>
                    ) : row.href ? (
                      <Link href={row.href} className="hover:underline">
                        {row.value}
                      </Link>
                    ) : (
                      row.value
                    )}
                  </dd>
                </div>
              ))}
              {i.mapUrl && (
                <div className="flex items-center justify-between gap-4 py-2.5 text-sm">
                  <dt className="text-text-subtle">Location</dt>
                  <dd>
                    <a href={i.mapUrl} target="_blank" rel="noopener noreferrer" className="flex items-center gap-1 text-text hover:underline">
                      Open map <ArrowUpRight size={14} strokeWidth={1.75} />
                    </a>
                  </dd>
                </div>
              )}
            </dl>
            {i.photo && (
              <a href={i.photo} target="_blank" rel="noreferrer" className="block">
                <MediaImage src={i.photo} alt="Photo attached to the issue" className="h-80 w-full" />
              </a>
            )}
            {i.voice && (
              <div className="flex flex-col gap-1.5">
                <span className="text-sm text-text-subtle">Voice note</span>
                <audio controls src={i.voice} className="w-full" />
              </div>
            )}
          </CardContent>
        </Card>

        {d.canResolve && (
          <IssueActions
            isOpen={i.isOpen}
            reporterFirst={i.reporterFirst}
            hasReporter={!!i.reported_by}
            busy={d.busy}
            question={d.question}
            onQuestion={d.setQuestion}
            onAsk={d.ask}
            askedThreadHref={d.askedThreadHref}
            note={d.note}
            onNote={d.setNote}
            canClose={d.canClose}
            onResolve={d.resolve}
            onDismiss={d.dismiss}
            closedLabel={i.closedLabel}
            closedBy={i.closed_by}
            closed={i.closed}
            resolutionNote={i.resolution_note}
            onReopen={d.reopen}
          />
        )}
      </div>
    </div>
  );
}
