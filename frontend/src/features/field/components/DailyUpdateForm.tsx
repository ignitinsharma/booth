"use client";
import { CircleCheck, CloudOff, Info, Loader2, MapPinOff, Minus, Plus, Send } from "lucide-react";
import { EmptyState } from "@/components/shared/EmptyState";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Popover, PopoverContent, PopoverTitle, PopoverTrigger } from "@/components/ui/popover";
import { SkeletonCard } from "@/components/skeleton/SkeletonCard";
import { SkeletonField } from "@/components/skeleton/SkeletonField";
import { SkeletonLine } from "@/components/skeleton/SkeletonLine";
import { SkeletonPill } from "@/components/skeleton/SkeletonPill";
import { SkeletonRegion } from "@/components/skeleton/SkeletonRegion";
import { Textarea } from "@/components/ui/textarea";
import { cn } from "@/lib/utils";
import { useDailyUpdate } from "../hooks/useDailyUpdate";
import { BoothSwitch } from "./BoothSwitch";

type Props = { d: ReturnType<typeof useDailyUpdate>; onCancel: () => void };

/** The daily update fields inside the shared modal host. */
export function DailyUpdateForm({ d, onCancel }: Props) {
  if (d.error) {
    return (
      <EmptyState icon={CloudOff} title="Couldn't load today's update" message={d.error} action={<Button variant="outline" onClick={d.retry}>Try again</Button>} />
    );
  }
  if (d.isLoading) {
    return (
      <SkeletonRegion label="Loading daily update" className="flex flex-col gap-4">
        <SkeletonCard className="gap-4 px-5">
          <div className="flex items-center justify-between gap-3">
            <SkeletonLine className="h-4 w-40" />
            <SkeletonLine className="h-3 w-28" />
          </div>
          <SkeletonField />
          <SkeletonField variant="textarea" />
        </SkeletonCard>
        <SkeletonCard className="gap-4 px-5">
          <SkeletonLine className="h-4 w-32" />
          <SkeletonField variant="textarea" />
        </SkeletonCard>
        <SkeletonPill className="h-11 w-full" />
      </SkeletonRegion>
    );
  }
  if (d.noBooth) {
    return <EmptyState icon={MapPinOff} title="No booth assigned yet" message="Your leader will add you to a booth. Then you can send daily updates." />;
  }
  if (d.allDone) {
    return <EmptyState icon={CircleCheck} title="All booths done for today" message="Your updates are saved or queued."
      action={<Button onClick={onCancel}>Close</Button>} />;
  }
  return (
    <>
      <BoothSwitch s={d.booth} />
      {d.alreadySent ? (
        <Card className="gap-3 px-5 py-5">
          <p className="flex items-center gap-2 text-sm font-medium text-text"><CircleCheck size={16} className="text-success" />
            {d.boothLabel} {d.queued ? "is queued for sending" : "is done for today"}.</p>
          <div className="flex gap-2">
            <Button type="button" variant="outline" onClick={onCancel}>Close</Button>
            <Button type="button" onClick={d.selectNext}>Go to {d.nextPending}</Button>
          </div>
        </Card>
      ) : (
      <form onSubmit={d.submit} noValidate aria-busy={d.isSaving} className={cn("min-w-0 transition-opacity", d.booth.isSwitching && "opacity-60")}>
        <fieldset disabled={d.isSaving || d.booth.isSwitching} className="flex min-w-0 flex-col gap-4">
          <Card className="gap-4 px-5">
            <div className="flex items-center justify-between gap-3">
              <span className="text-sm font-medium text-text">{d.boothLabel}</span>
              <span className="text-xs text-text-subtle">
                Tasks done in the last 24h <span className="ml-1 text-sm font-semibold tabular-nums text-text">{d.doneToday}</span>
              </span>
            </div>
            <div className="flex flex-col gap-2">
              <Label htmlFor="daily-households">Households visited</Label>
              <div className="flex items-center gap-2">
                <Button type="button" variant="outline" size="icon" className="size-11 rounded-full" aria-label="One fewer" onClick={() => d.addHouseholds(-1)} disabled={d.households === "0"}>
                  <Minus />
                </Button>
                <Input
                  id="daily-households"
                  type="text"
                  inputMode="numeric"
                  pattern="[0-9]*"
                  value={d.households}
                  onChange={(e) => d.setHouseholds(e.target.value)}
                  onBlur={d.blurHouseholds}
                  onFocus={(e) => e.target.select()}
                  onKeyDown={(e) => { if (e.key === "ArrowUp" || e.key === "ArrowDown") e.preventDefault(); }}
                  aria-describedby="daily-households-limit"
                  className="h-11 w-24 text-center text-lg tabular-nums"
                />
                <Button type="button" variant="outline" size="icon" className="size-11 rounded-full" aria-label="One more" onClick={() => d.addHouseholds(1)} disabled={Number(d.households || 0) >= d.maximum}>
                  <Plus />
                </Button>
              </div>
              <p id="daily-households-limit" role="status" className="min-h-4 text-xs text-warning-subtle-text">{d.limitMessage}</p>
            </div>
          </Card>

          <Card className="gap-3 px-5">
            <div className="flex items-center gap-2">
              <Label htmlFor="daily-summary">What did you do today? Any problems?</Label>
              <Popover>
                <PopoverTrigger render={<Button type="button" variant="ghost" size="icon" className="size-8" aria-label="What to include in your update"><Info size={16} /></Button>} />
                <PopoverContent className="p-3 text-sm text-text">
                  <PopoverTitle className="font-medium">What to write</PopoverTitle>
                  <p>Work you completed today.</p>
                  <p>Anything blocked or any problem.</p>
                  <p>Who is affected.</p>
                </PopoverContent>
              </Popover>
            </div>
            <Textarea id="daily-summary" value={d.summary} onChange={(e) => d.setSummary(e.target.value)}
              maxLength={d.notesMax} placeholder="Visited the east lane; road blocked near the school." />
            <p className="text-right text-xs tabular-nums text-text-subtle">{d.summary.length}/{d.notesMax}</p>
          </Card>

          {d.saveError && <p role="alert" className="text-sm text-danger">{d.saveError}</p>}
          <div className="flex gap-2">
            <Button type="button" variant="outline" onClick={onCancel} disabled={d.isBusy}>Cancel</Button>
            <Button type="submit" className="h-12 flex-1 rounded-md text-base" disabled={d.isSaving}>
              {d.isSaving ? <Loader2 className="animate-spin" /> : <Send />}
              {d.isSaving ? "Sending…" : d.submitLabel}
            </Button>
          </div>
          {d.remaining && <p className="text-center text-xs text-text-subtle">{d.remaining}</p>}
        </fieldset>
      </form>
      )}
    </>
  );
}
