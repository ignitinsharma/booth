"use client";
import { motion } from "motion/react";
import { Camera, CircleCheck, CloudOff, FileAudio, Loader2, MapPin, MapPinOff, Mic, Send, Square, WifiOff, X } from "lucide-react";
import { EmptyState } from "@/components/shared/EmptyState";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { ChoiceGroup } from "@/components/ui/choice-group";
import { Label } from "@/components/ui/label";
import { SkeletonCard } from "@/components/skeleton/SkeletonCard";
import { SkeletonField } from "@/components/skeleton/SkeletonField";
import { SkeletonLine } from "@/components/skeleton/SkeletonLine";
import { SkeletonPill } from "@/components/skeleton/SkeletonPill";
import { SkeletonRegion } from "@/components/skeleton/SkeletonRegion";
import { Textarea } from "@/components/ui/textarea";
import { fadeUp } from "@/lib/motion";
import { URGENCY, useReportIssue } from "../hooks/useReportIssue";

const BIG = "h-12 w-full rounded-md text-base";

function Removable({ children, onRemove, label }: { children: React.ReactNode; onRemove: () => void; label: string }) {
  return (
    <div className="flex items-center gap-2 rounded-md bg-neutral-subtle py-1.5 pr-1.5 pl-3 text-sm text-text">
      {children}
      <button type="button" aria-label={label} onClick={onRemove} className="ml-auto flex size-7 shrink-0 items-center justify-center rounded-md text-text-subtle hover:bg-surface hover:text-text">
        <X size={14} />
      </button>
    </div>
  );
}

type Props = { r: ReturnType<typeof useReportIssue>; onClose: () => void };

/** Report an issue, shared by the /user/report page and the modal. */
export function ReportIssueForm({ r, onClose }: Props) {
  const v = r.voice;

  if (r.sentId || r.savedOffline) {
    return (
      <motion.div variants={fadeUp} initial="hidden" animate="show">
        <EmptyState
          icon={r.savedOffline ? WifiOff : CircleCheck}
          title={r.savedOffline ? "Saved on your phone" : r.isAdmin ? `Issue #${r.sentId} reported` : `Issue #${r.sentId} sent to your leader`}
          message={r.savedOffline ? "There's no signal right now. It will be sent to your leader automatically when signal returns." : r.isAdmin ? "The issue is linked to this task." : "They see it straight away. You'll hear back in Messages."}
          action={
            <div className="flex w-full flex-col gap-2">
              <Button className={BIG} onClick={onClose}>{r.isAdmin ? "Close" : "Back to home"}</Button>
              <Button variant="outline" className={BIG} onClick={r.reportAnother}>Report another</Button>
            </div>
          }
        />
      </motion.div>
    );
  }

  if (r.error) {
    return <EmptyState icon={CloudOff} title="Couldn't load the form" message={r.error} action={<Button variant="outline" onClick={r.retry}>Try again</Button>} />;
  }
  if (r.isLoading) {
    return (
      <SkeletonRegion label="Loading report form" className="flex flex-col gap-4">
        <SkeletonCard className="gap-3 px-5">
          <SkeletonLine className="h-4 w-24" />
          <SkeletonField variant="choice" />
          <SkeletonLine className="h-4 w-28" />
          <SkeletonField variant="choice" />
        </SkeletonCard>
        <SkeletonCard className="gap-3 px-5">
          <SkeletonField variant="textarea" />
          <SkeletonField variant="choice" />
          <SkeletonPill className="h-24 w-full" />
        </SkeletonCard>
        <SkeletonPill className="h-11 w-full" />
      </SkeletonRegion>
    );
  }
  if (r.noBooth) {
    return <EmptyState icon={MapPinOff} title="No booth assigned yet" message="Your leader will add you to a booth. Then you can report from here." />;
  }

  return (
    <form onSubmit={r.submit} noValidate aria-busy={r.isSending} className="min-w-0">
      <fieldset disabled={r.isSending} className="flex min-w-0 flex-col gap-4">
        {r.blocking && <p className="rounded-md border-l-4 border-warning bg-warning-subtle/50 px-4 py-3 text-sm text-text">{r.blocking}</p>}

        <Card className="gap-3 px-5">
          <span className="text-sm font-medium text-text">Which booth?</span>
          <ChoiceGroup label="Which booth?" items={r.boothItems} value={r.booth} onChange={r.setBooth} />
          <span className="mt-2 text-sm font-medium text-text">What happened?</span>
          <ChoiceGroup label="What happened?" items={r.kindItems} value={r.kind} onChange={r.setKind} wrap />
        </Card>

        <Card className="gap-3 px-5">
          <Label htmlFor="report-text">Tell us in your own words</Label>
          <Textarea id="report-text" value={r.text} onChange={(e) => r.setText(e.target.value)} placeholder="ਪੰਜਾਬੀ, हिन्दी or English — whatever is easier" />

          {r.photoPreview && (
            <div className="relative w-fit">
              {/* eslint-disable-next-line @next/next/no-img-element -- local preview of the chosen photo */}
              <img src={r.photoPreview} alt="Photo to send" className="max-h-40 rounded-md border border-border/60 object-cover" />
              <button type="button" aria-label="Remove photo" onClick={() => r.setPhoto(null)} className="absolute -top-2 -right-2 flex size-7 items-center justify-center rounded-md bg-primary text-text-inverse">
                <X size={14} />
              </button>
            </div>
          )}

          {r.photoUploading && <p role="status" className="text-xs text-text-subtle">Uploading photo…</p>}
          {r.photoUploadError && <p role="alert" className="text-sm text-danger">{r.photoUploadError}</p>}
          {v.isRecording && (
            <div role="status" className="flex items-center gap-3 rounded-md bg-warning-subtle/60 px-4 py-2.5 text-sm text-text">
              <span className="size-2.5 animate-pulse rounded-full bg-danger" aria-hidden />
              Recording <span className="tabular-nums text-text-subtle">{v.elapsed}</span>
              <Button type="button" size="sm" variant="outline" className="ml-auto" onClick={v.stop}>
                <Square /> Stop
              </Button>
            </div>
          )}
          {v.url && !v.isRecording && (
            <Removable label="Remove voice note" onRemove={v.clear}>
              <audio controls src={v.url} className="h-9 min-w-0 flex-1" aria-label="Your voice note" />
            </Removable>
          )}
          {r.voiceUploading && <p role="status" className="text-xs text-text-subtle">Uploading voice note…</p>}
          {r.voiceUploadError && <p role="alert" className="text-sm text-danger">{r.voiceUploadError}</p>}
          {r.locationLabel && (
            <Removable label="Remove location" onRemove={r.location.clear}>
              <MapPin size={16} strokeWidth={1.75} className="text-success" /> {r.locationLabel}
            </Removable>
          )}

          <div className="flex flex-wrap gap-2">
            {!r.photoPreview && (
              <Button type="button" variant="outline" nativeButton={false} render={<label htmlFor="report-photo" />} className="cursor-pointer">
                <Camera /> Photo
              </Button>
            )}
            {!v.file && !v.isRecording &&
              (v.needsFile ? (
                <Button type="button" variant="outline" nativeButton={false} render={<label htmlFor="report-voice" />} className="cursor-pointer">
                  <FileAudio /> Choose a voice file
                </Button>
              ) : (
                <Button type="button" variant="outline" onClick={v.start} disabled={v.isStarting}>
                  {v.isStarting ? <Loader2 className="animate-spin" /> : <Mic />} Voice note
                </Button>
              ))}
            {!r.location.coords && (
              <Button type="button" variant="outline" onClick={r.location.request} disabled={r.location.status === "locating"}>
                {r.location.status === "locating" ? <Loader2 className="animate-spin" /> : <MapPin />}
                {r.location.status === "locating" ? "Getting location…" : "Location"}
              </Button>
            )}
          </div>
          <input
            id="report-photo"
            type="file"
            accept="image/*"
            capture="environment"
            className="sr-only"
            onChange={(e) => {
              r.setPhoto(e.target.files?.[0] ?? null);
              e.target.value = "";
            }}
          />
          <input
            id="report-voice"
            type="file"
            accept="audio/*"
            className="sr-only"
            onChange={(e) => {
              v.chooseFile(e.target.files?.[0] ?? null);
              e.target.value = "";
            }}
          />
          {(v.message || r.location.message) && <p className="text-xs text-warning-subtle-text">{v.message || r.location.message}</p>}
          <p className="text-xs text-text-subtle">Speaking is fine. Record a voice note instead of typing.</p>
        </Card>

        <Card className="gap-3 px-5">
          <span className="text-sm font-medium text-text">How urgent?</span>
          <ChoiceGroup label="How urgent?" items={URGENCY} value={r.priority} onChange={r.setPriority} />
        </Card>

        {r.sendError && <p role="alert" className="text-sm text-danger">{r.sendError}</p>}
        <Button type="submit" className={`${BIG} bg-danger text-text-inverse hover:bg-danger/90`} disabled={!r.canSend}>
          {r.isSending ? <Loader2 className="animate-spin" /> : <Send />}
          {r.isSending ? "Sending…" : "Submit report"}
        </Button>
      </fieldset>
    </form>
  );
}
