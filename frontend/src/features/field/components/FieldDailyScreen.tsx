"use client";
import Link from "next/link";
import { ArrowLeft, CircleCheck, CloudOff, Loader2, MapPinOff, Minus, Plus, Send } from "lucide-react";
import { EmptyState } from "@/components/shared/EmptyState";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { ChoiceGroup } from "@/components/ui/choice-group";
import { Skeleton } from "@/components/ui/skeleton";
import { Textarea } from "@/components/ui/textarea";
import { cn } from "@/lib/utils";
import { PROBLEM_OPTIONS, useDailyUpdate } from "../hooks/useDailyUpdate";
import { BoothSwitch } from "./BoothSwitch";

export function FieldDailyScreen() {
  const d = useDailyUpdate();
  return (
    <div className="flex flex-col gap-4">
      <Link href="/user" className="inline-flex w-fit items-center gap-1.5 rounded-md text-sm text-text-subtle hover:text-text">
        <ArrowLeft size={16} strokeWidth={1.75} /> Home
      </Link>
      <div>
        <h1 className="text-2xl font-medium tracking-tight text-text">Daily update</h1>
        <p className="text-sm text-text-subtle">{d.date || " "}</p>
      </div>

      {d.error ? (
        <EmptyState icon={CloudOff} title="Couldn't load today's update" message={d.error} action={<Button variant="outline" onClick={d.retry}>Try again</Button>} />
      ) : d.isLoading ? (
        <div aria-busy aria-label="Loading daily update" className="flex flex-col gap-3">
          {[0, 1, 2].map((i) => <Skeleton key={i} className="h-28 rounded-lg" />)}
        </div>
      ) : d.noBooth ? (
        <EmptyState icon={MapPinOff} title="No booth assigned yet" message="Your leader will add you to a booth. Then you can send daily updates." />
      ) : (
        <>
          <BoothSwitch s={d.booth} />
          <form onSubmit={d.submit} noValidate aria-busy={d.isSaving} className={cn("min-w-0 transition-opacity", d.booth.isSwitching && "opacity-60")}>
            <fieldset disabled={d.isSaving || d.booth.isSwitching} className="flex min-w-0 flex-col gap-4">
              {d.alreadySent && (
                <p className="flex items-center gap-2 rounded-md border-l-4 border-success bg-success-subtle/60 px-4 py-3 text-sm text-text">
                  <CircleCheck size={16} className="shrink-0 text-success" /> Already sent today. You can edit and save again.
                </p>
              )}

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
                    <Button type="button" variant="outline" size="icon" className="size-11 rounded-full" aria-label="One fewer" onClick={() => d.addHouseholds(-1)} disabled={d.households === 0}>
                      <Minus />
                    </Button>
                    <Input
                      id="daily-households"
                      type="number"
                      inputMode="numeric"
                      min={0}
                      value={d.households}
                      onChange={(e) => d.setHouseholds(e.target.value)}
                      className="h-11 w-24 text-center text-lg tabular-nums"
                    />
                    <Button type="button" variant="outline" size="icon" className="size-11 rounded-full" aria-label="One more" onClick={() => d.addHouseholds(1)}>
                      <Plus />
                    </Button>
                  </div>
                </div>
              </Card>

              <Card className="gap-3 px-5">
                <Label htmlFor="daily-summary">What did you do today?</Label>
                <Textarea id="daily-summary" value={d.summary} onChange={(e) => d.setSummary(e.target.value)} placeholder="Short is fine" />
              </Card>

              <Card className="gap-3 px-5">
                <span className="text-sm font-medium text-text">Any problem today?</span>
                <ChoiceGroup label="Any problem today?" items={PROBLEM_OPTIONS} value={d.problem} onChange={d.setProblem} />
              </Card>

              {d.saveError && <p role="alert" className="text-sm text-danger">{d.saveError}</p>}
              <Button type="submit" className="h-12 w-full rounded-md text-base">
                {d.isSaving ? <Loader2 className="animate-spin" /> : <Send />}
                {d.isSaving ? "Sending…" : d.submitLabel}
              </Button>
              {d.remaining && <p className="text-center text-xs text-text-subtle">{d.remaining}</p>}
            </fieldset>
          </form>
        </>
      )}
    </div>
  );
}
