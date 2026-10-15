"use client";
import Link from "next/link";
import { motion } from "motion/react";
import { ArrowLeft, Camera, CircleCheck, CloudOff, FileAudio, Loader2, MapPin, MapPinOff, Mic, Send, Square, X } from "lucide-react";
import { EmptyState } from "@/components/shared/EmptyState";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Label } from "@/components/ui/label";
import { PillTabs } from "@/components/ui/pill-tabs";
import { Skeleton } from "@/components/ui/skeleton";
import { Textarea } from "@/components/ui/textarea";
import { fadeUp } from "@/lib/motion";
import { URGENCY, useReportIssue } from "../hooks/useReportIssue";

const BIG = "h-12 w-full rounded-pill text-base";

function Removable({ children, onRemove, label }: { children: React.ReactNode; onRemove: () => void; label: string }) {
  return (
    <div className="flex items-center gap-2 rounded-item bg-surface-soft py-1.5 pr-1.5 pl-3 text-sm text-ink">
      {children}
      <button type="button" aria-label={label} onClick={onRemove} className="ml-auto flex size-7 shrink-0 items-center justify-center rounded-pill text-ink-muted hover:bg-surface hover:text-ink">
        <X size={14} />
      </button>
    </div>
  );
}

export function FieldReportScreen() {
  const r = useReportIssue();
  const v = r.voice;
  const back = (
    <Link href={r.backHref} className="inline-flex w-fit items-center gap-1.5 rounded-pill text-sm text-ink-muted hover:text-ink">
      <ArrowLeft size={16} strokeWidth={1.75} /> {r.backLabel}
    </Link>
  );

  if (r.sentId) {
    return (
      <motion.div variants={fadeUp} initial="hidden" animate="show">
        <EmptyState
          icon={CircleCheck}
          title={`Issue #${r.sentId} sent to your leader`}
          message="They see it straight away. You'll hear back in Messages."
          action={
            <div className="flex w-full flex-col gap-2">
              <Button className={BIG} nativeButton={false} render={<Link href="/m" />}>Back to home</Button>
              <Button variant="outline" className={BIG} onClick={r.reportAnother}>Report another</Button>
            </div>
          }
        />
      </motion.div>
    );
  }

  return (
    <div className="flex flex-col gap-4">
      {back}
      <div>
        <h1 className="text-2xl font-medium tracking-tight text-ink">Report something</h1>
        <p className="text-sm text-ink-muted">Your leader sees this immediately</p>
      </div>

      {r.error ? (
        <EmptyState icon={CloudOff} title="Couldn't load the form" message={r.error} action={<Button variant="outline" onClick={r.retry}>Try again</Button>} />
      ) : r.isLoading ? (
        <div aria-busy aria-label="Loading form" className="flex flex-col gap-3">
          {[0, 1, 2].map((i) => <Skeleton key={i} className="h-24 rounded-card" />)}
          <Skeleton className="h-48 rounded-card" />
        </div>
      ) : r.noBooth ? (
        <EmptyState icon={MapPinOff} title="No booth assigned yet" message="Your leader will add you to a booth. Then you can report from here." />
      ) : (
        <form onSubmit={r.submit} noValidate aria-busy={r.isSending} className="min-w-0">
          <fieldset disabled={r.isSending} className="flex min-w-0 flex-col gap-4">
            {r.blocking && <p className="rounded-item border-l-4 border-data-orange bg-tint-peach/50 px-4 py-3 text-sm text-ink">{r.blocking}</p>}

            <Card className="gap-3 px-5">
              <span className="text-sm font-medium text-ink">Which booth?</span>
              <PillTabs label="Which booth?" items={r.boothItems} value={r.booth} onChange={r.setBooth} />
              <span className="mt-2 text-sm font-medium text-ink">What happened?</span>
              <PillTabs label="What happened?" items={r.kindItems} value={r.kind} onChange={r.setKind} wrap />
            </Card>

            <Card className="gap-3 px-5">
              <Label htmlFor="report-text">Tell us in your own words</Label>
              <Textarea id="report-text" value={r.text} onChange={(e) => r.setText(e.target.value)} placeholder="ਪੰਜਾਬੀ, हिन्दी or English — whatever is easier" />

              {r.photoPreview && (
                <div className="relative w-fit">
                  {/* eslint-disable-next-line @next/next/no-img-element -- local preview of the chosen photo */}
                  <img src={r.photoPreview} alt="Photo to send" className="max-h-40 rounded-item border border-border/60 object-cover" />
                  <button type="button" aria-label="Remove photo" onClick={() => r.setPhoto(null)} className="absolute -top-2 -right-2 flex size-7 items-center justify-center rounded-pill bg-dark text-dark-foreground shadow-card">
                    <X size={14} />
                  </button>
                </div>
              )}

              {v.isRecording && (
                <div role="status" className="flex items-center gap-3 rounded-item bg-tint-peach/60 px-4 py-2.5 text-sm text-ink">
                  <span className="size-2.5 animate-pulse rounded-pill bg-data-red" aria-hidden />
                  Recording <span className="tabular-nums text-ink-muted">{v.elapsed}</span>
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
              {r.locationLabel && (
                <Removable label="Remove location" onRemove={r.location.clear}>
                  <MapPin size={16} strokeWidth={1.75} className="text-data-green" /> {r.locationLabel}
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
              {(v.message || r.location.message) && <p className="text-xs text-data-orange">{v.message || r.location.message}</p>}
              <p className="text-xs text-ink-muted">Speaking is fine. Record a voice note instead of typing.</p>
            </Card>

            <Card className="gap-3 px-5">
              <span className="text-sm font-medium text-ink">How urgent?</span>
              <PillTabs label="How urgent?" items={URGENCY} value={r.priority} onChange={r.setPriority} />
            </Card>

            {r.sendError && <p role="alert" className="text-sm text-data-red">{r.sendError}</p>}
            <Button type="submit" className={`${BIG} bg-data-red text-dark-foreground hover:bg-data-red/90`} disabled={!r.canSend}>
              {r.isSending ? <Loader2 className="animate-spin" /> : <Send />}
              {r.isSending ? "Sending…" : "Submit report"}
            </Button>
          </fieldset>
        </form>
      )}
    </div>
  );
}
