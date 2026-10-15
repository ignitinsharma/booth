"use client";
import Link from "next/link";
import { ArrowLeft, ArrowUpRight, ClipboardPlus, CloudOff, SearchX } from "lucide-react";
import { EmptyState } from "@/components/shared/EmptyState";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { cn } from "@/lib/utils";
import { useIssueDetail } from "../hooks/useIssueDetail";
import { IssueActions } from "./IssueActions";

export function IssueDetailScreen() {
  const d = useIssueDetail();
  const i = d.issue;

  const back = (
    <Link href="/issues" className="inline-flex w-fit items-center gap-1.5 rounded-pill text-sm text-ink-muted hover:text-ink">
      <ArrowLeft size={16} strokeWidth={1.75} /> Issues
    </Link>
  );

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
        <Skeleton className="h-4 w-20 rounded-pill" />
        <Skeleton className="h-28 w-full max-w-3xl rounded-item" />
        <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
          <Skeleton className="h-72 rounded-card" />
          <Skeleton className="h-72 rounded-card" />
        </div>
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-col gap-3">
        {back}
        <div className="flex flex-wrap items-center gap-2 text-sm text-ink-muted">
          <span className="size-2 rounded-pill" style={{ background: i.statusInfo.color }} aria-hidden />
          <span className="font-medium text-ink">#{i.id}</span> · Booth {i.booth_number} · {i.kindLabel}
          {i.priorityChip && <span className={cn("rounded-pill px-2.5 py-0.5 text-xs font-medium", i.priorityChip.className)}>{i.priorityChip.label}</span>}
          <span className="rounded-pill bg-surface px-2.5 py-0.5 text-xs font-medium text-ink">{i.statusInfo.label}</span>
        </div>
        <h1 className="max-w-3xl text-2xl font-medium tracking-tight whitespace-pre-wrap text-ink md:text-3xl">“{i.text}”</h1>
        <div className="flex flex-wrap items-center gap-3">
          <p className="mr-auto text-sm text-ink-muted">
            Reported by {i.reported_by ?? "unknown"} · {i.reported}
          </p>
          {d.canResolve && i.status === "open" && (
            <Button variant="outline" onClick={d.acknowledge} disabled={d.busy}>
              Acknowledge
            </Button>
          )}
          {d.canCreateTask && i.isOpen && !i.follow_up_task && (
            <Button nativeButton={false} render={<Link href={`/tasks/new?issue=${i.id}`} />}>
              <ClipboardPlus /> Create task
            </Button>
          )}
        </div>
      </div>

      {d.actionError && <p role="alert" className="text-sm text-data-red">{d.actionError}</p>}

      <div className="grid grid-cols-1 items-start gap-4 lg:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle>Details</CardTitle>
          </CardHeader>
          <CardContent className="flex flex-col gap-4">
            <dl className="divide-y divide-border/60">
              {i.details.map((row) => (
                <div key={row.label} className="flex items-center justify-between gap-4 py-2.5 text-sm">
                  <dt className="shrink-0 text-ink-muted">{row.label}</dt>
                  <dd className="truncate text-right text-ink">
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
              {i.mapUrl && (
                <div className="flex items-center justify-between gap-4 py-2.5 text-sm">
                  <dt className="text-ink-muted">Location</dt>
                  <dd>
                    <a href={i.mapUrl} target="_blank" rel="noopener noreferrer" className="flex items-center gap-1 text-ink hover:underline">
                      Open map <ArrowUpRight size={14} strokeWidth={1.75} />
                    </a>
                  </dd>
                </div>
              )}
            </dl>
            {i.photo && (
              <a href={i.photo} target="_blank" rel="noreferrer" className="block overflow-hidden rounded-item border border-border/60">
                {/* eslint-disable-next-line @next/next/no-img-element -- user upload served by the API, size unknown */}
                <img src={i.photo} alt="Photo attached to the issue" className="max-h-80 w-full object-cover" />
              </a>
            )}
            {i.voice && (
              <div className="flex flex-col gap-1.5">
                <span className="text-sm text-ink-muted">Voice note</span>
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
