"use client";
import { Camera, CircleCheck, CirclePause, CloudOff, Loader2, Pause, Play, SearchX, Send, TriangleAlert, WifiOff, X } from "lucide-react";
import { ConfirmButton } from "@/components/shared/ConfirmButton";
import { EmptyState } from "@/components/shared/EmptyState";
import { TaskHistory } from "@/features/tasks/components/TaskHistory";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Label } from "@/components/ui/label";
import { Input } from "@/components/ui/input";
import { SkeletonCard } from "@/components/skeleton/SkeletonCard";
import { SkeletonLine } from "@/components/skeleton/SkeletonLine";
import { SkeletonPill } from "@/components/skeleton/SkeletonPill";
import { SkeletonRegion } from "@/components/skeleton/SkeletonRegion";
import { Textarea } from "@/components/ui/textarea";
import { cn } from "@/lib/utils";
import type { useFieldTask } from "../hooks/useFieldTask";
import { Lozenge } from "@/components/ui/lozenge";
import { ReportIssueButton } from "./ReportIssueButton";

const BIG = "h-12 w-full rounded-lg text-base";
const HALF = "h-12 w-full min-w-0 flex-col gap-0 px-1 text-xs leading-tight whitespace-normal sm:flex-row sm:gap-2 sm:px-6 sm:text-base";

/** The task screen itself, shared by the full page and the modal. `back` is page-only chrome. */
export function FieldTaskContent({ f, back, section = "field" }: { f: ReturnType<typeof useFieldTask>; back?: React.ReactNode; section?: "field" | "start" | "blocking" | "body" }) {
  if (section === "start" || section === "blocking") {
    if (!f.task || !f.isOpen || f.isLoading || f.error || f.notFound) return null;
    if (section === "start") return f.isPendingTask ? (
      <Button size="sm" className="max-md:h-10" onClick={f.start} disabled={f.isStarting}>
        {f.isStarting ? <Loader2 className="animate-spin" /> : <Play />}
        {f.isStarting ? "Starting…" : "Start task"}
      </Button>
    ) : null;
    return (
      <ReportIssueButton variant="outline" size="sm" className="max-md:h-10" taskId={f.reportTaskId}>
        <TriangleAlert /> Something is blocking me
      </ReportIssueButton>
    );
  }
  if (f.notFound) return <div className="flex flex-col gap-4">{back}<EmptyState icon={SearchX} title="Task not found" message="It may have been reassigned to someone else." /></div>;
  if (f.error) return <div className="flex flex-col gap-4">{back}<EmptyState icon={CloudOff} title="Couldn't load this task" message={f.error} action={<Button variant="outline" onClick={f.retry}>Try again</Button>} /></div>;
  if (f.isLoading || !f.task) {
    return (
      <SkeletonRegion label="Loading task" className="flex flex-col gap-4">
        {back}
        <SkeletonCard className="gap-3 px-5">
          <div className="flex items-center justify-between gap-2">
            <SkeletonPill className="h-5 w-20" />
            <SkeletonLine className="h-3 w-16" />
          </div>
          <SkeletonLine className="h-5 w-3/4" />
          <SkeletonLine className="h-3 w-1/2" />
          <div className="flex flex-col gap-2 border-t border-border/60 pt-3">
            <SkeletonLine className="h-3 w-20" />
            <SkeletonLine className="h-3.5 w-full" />
            <SkeletonLine className="h-3.5 w-5/6" />
          </div>
        </SkeletonCard>
        <SkeletonPill className="h-12 w-full" />
        <SkeletonCard className="gap-3 px-5 py-5">
          <SkeletonLine className="h-3 w-28" />
          <SkeletonPill className="h-24 w-full rounded-lg" />
          <SkeletonPill className="h-9 w-32" />
        </SkeletonCard>
      </SkeletonRegion>
    );
  }
  const t = f.task;

  return (
    <div className="flex flex-col gap-4">
      {back}

      {section === "field" && <Card className="gap-3 px-5">
        <div className="flex items-center justify-between gap-2">
          <Lozenge tone={t.chip.tone}>{t.chip.label}</Lozenge>
          <span className={cn("text-xs tabular-nums", t.overdue ? "text-danger" : "text-text-subtle")}>{t.due}</span>
        </div>
        <h1 className="text-lg font-semibold text-text">{t.title}</h1>
        <p className="flex items-center gap-2 text-xs text-text-subtle">
          {t.meta} · <Lozenge tone={t.status.tone}>{t.status.label}</Lozenge>
        </p>
        <div className="border-t border-border/60 pt-3">
          <p className="mb-1 text-xs font-medium text-text-subtle">Instructions</p>
          <p className="text-sm whitespace-pre-wrap text-text">{t.instructions}</p>
        </div>
      </Card>}

      {f.actionError && <p role="alert" className="text-sm text-danger">{f.actionError}</p>}
      {f.savedOffline && (
        <p role="status" className="flex items-center gap-2 rounded-md border border-warning bg-warning-subtle px-3 py-2 text-sm text-warning-subtle-text">
          <WifiOff size={16} strokeWidth={1.75} className="shrink-0" /> {f.savedOffline}
        </p>
      )}
      {f.isOnHold && (
        <div role="status" className="flex gap-3 rounded-lg border border-warning bg-warning-subtle px-4 py-3 text-warning-subtle-text">
          <CirclePause size={20} strokeWidth={1.75} className="shrink-0" />
          <div className="min-w-0">
            <p className="text-sm font-semibold">On hold · {f.holdInfo.when}</p>
            {f.holdInfo.reason && <p className="mt-1 break-words text-sm whitespace-pre-wrap">{f.holdInfo.reason}</p>}
          </div>
        </div>
      )}

      {f.isOpen &&
        (f.isPendingTask ? section === "field" && (
          <Button className={BIG} onClick={f.start} disabled={f.isStarting}>
            {f.isStarting ? <Loader2 className="animate-spin" /> : <Play />}
            {f.isStarting ? "Starting…" : "Start task"}
          </Button>
        ) : f.isOnHold ? (
          <Button className={section === "body" ? "w-full whitespace-nowrap" : BIG} onClick={f.resumeTask} disabled={f.isBusy}>
            {f.isResuming ? <Loader2 className="animate-spin" /> : <Play />}
            {f.isResuming ? "Resuming…" : "Resume task"}
          </Button>
        ) : (
          <>
            <Card className="px-5">
              <form onSubmit={f.sendUpdate} noValidate className="flex flex-col gap-3">
                <Label htmlFor="update-note">Progress update</Label>
                <Textarea id="update-note" value={f.note} onChange={(e) => f.setNote(e.target.value)} placeholder="e.g. 4 of 9 households done" disabled={f.isBusy} />
                {f.preview ? (
                  <div className="relative w-fit">
                    {/* eslint-disable-next-line @next/next/no-img-element -- local preview of the chosen photo */}
                    <img src={f.preview} alt="Photo to send" className="max-h-40 rounded-md border border-border/60 object-cover" />
                    <button
                      type="button"
                      aria-label="Remove photo"
                      onClick={() => f.setPhoto(null)}
                      disabled={f.isBusy}
                      className="absolute -top-2 -right-2 flex size-7 items-center justify-center rounded-md bg-primary text-text-inverse"
                    >
                      <X size={14} />
                    </button>
                  </div>
                ) : (
                  <Button variant="outline" nativeButton={false} render={<label htmlFor="update-photo" />} className="w-fit cursor-pointer" disabled={f.isBusy}>
                    <Camera /> Add photo
                  </Button>
                )}
                {f.isUploading && <p role="status" className="text-xs text-text-subtle">Uploading photo…</p>}
                {f.uploadError && <p role="alert" className="text-sm text-danger">{f.uploadError}</p>}
                <input
                  id="update-photo"
                  type="file"
                  accept="image/*"
                  capture="environment"
                  className="sr-only"
                  disabled={f.isBusy}
                  onChange={(e) => {
                    f.setPhoto(e.target.files?.[0] ?? null);
                    e.target.value = ""; // choosing the same photo again still fires onChange
                  }}
                />
                <Button type="submit" variant="outline" className={section === "body" ? "w-full whitespace-nowrap" : BIG} disabled={!f.canSend}>
                  {f.isSending ? <Loader2 className="animate-spin" /> : <Send />}
                  {f.isSending ? "Sending…" : "Send update"}
                </Button>
                {f.sent && !f.note && <p className="text-sm text-success">{f.isAdmin ? "Update sent" : "Update sent to your leader"}</p>}
              </form>
            </Card>
            {f.showHoldStep ? (
              <Card className="gap-3 px-4 py-4">
                <form onSubmit={f.putOnHold} className="flex flex-col gap-3">
                  <Label htmlFor="hold-reason">Reason (optional)</Label>
                  <Input id="hold-reason" maxLength={200} value={f.holdReason}
                         onChange={(event) => f.setHoldReason(event.target.value)}
                         placeholder="A short reason" disabled={f.isBusy} />
                  <div className="grid grid-cols-2 gap-2">
                    <Button type="submit" size={section === "body" ? "default" : "lg"} className={section === "body" ? "w-full whitespace-nowrap" : HALF} disabled={f.isBusy}>
                      {f.isPuttingOnHold ? <Loader2 className="animate-spin" /> : <Pause />}
                      {f.isPuttingOnHold ? "Saving…" : "Confirm hold"}
                    </Button>
                    <Button type="button" variant="outline" size={section === "body" ? "default" : "lg"} className={section === "body" ? "w-full whitespace-nowrap" : HALF}
                            onClick={f.cancelHoldStep} disabled={f.isBusy}>Cancel</Button>
                  </div>
                </form>
              </Card>
            ) : (
              <div className={section === "body" ? "flex flex-col gap-2" : "grid grid-cols-2 gap-2"}>
                <Button variant="outline" size={section === "body" ? "default" : "lg"} className={section === "body" ? "w-full whitespace-nowrap" : HALF} onClick={f.openHoldStep} disabled={f.isBusy}>
                  <Pause /> Put on hold
                </Button>
                <ConfirmButton
                  title="Mark this task complete?"
                  description={f.isAdmin ? "This task will show as completed straight away." : "Your leader sees it as completed straight away."}
                  confirmLabel="Mark complete"
                  onConfirm={f.completeTask}
                  disabled={f.isBusy}
                  variant="default"
                  size={section === "body" ? "default" : "lg"}
                  className={section === "body" ? "w-full whitespace-nowrap" : cn(HALF, "bg-success text-text-inverse hover:bg-success/90")}
                >
                  {f.isCompleting ? <Loader2 className="animate-spin" /> : <CircleCheck />}
                  {f.isCompleting ? "Completing…" : "Mark complete"}
                </ConfirmButton>
              </div>
            )}
          </>
        ))}

      {section === "field" && f.isOpen && (
        <ReportIssueButton variant="ghost" className={BIG} taskId={f.reportTaskId}>
          <TriangleAlert /> Something is blocking me
        </ReportIssueButton>
      )}

      {section === "field" && t.events.length > 0 && (
        <Card>
          <CardHeader>
            <CardTitle>History</CardTitle>
          </CardHeader>
          <CardContent>
            <TaskHistory events={t.events} />
          </CardContent>
        </Card>
      )}
    </div>
  );
}
