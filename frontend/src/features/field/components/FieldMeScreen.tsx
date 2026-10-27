"use client";
import { ClipboardList, CloudOff, KeyRound, Loader2, LogOut, Send } from "lucide-react";
import { EmptyCard } from "@/components/shared/EmptyCard";
import { EmptyState } from "@/components/shared/EmptyState";
import { MessageAlertsCard } from "@/components/shared/MessageAlertsCard";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";
import { ChangePasswordButton } from "@/features/auth/components/ChangePasswordButton";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Lozenge } from "@/components/ui/lozenge";
import { SkeletonCard } from "@/components/skeleton/SkeletonCard";
import { SkeletonCircle } from "@/components/skeleton/SkeletonCircle";
import { SkeletonLine } from "@/components/skeleton/SkeletonLine";
import { SkeletonPill } from "@/components/skeleton/SkeletonPill";
import { SkeletonRegion } from "@/components/skeleton/SkeletonRegion";
import { cn } from "@/lib/utils";
import { useFieldMe } from "../hooks/useFieldMe";

export function FieldMeScreen() {
  const m = useFieldMe();
  return (
    <div className="flex flex-col gap-4">
      <h1 className="text-2xl font-semibold tracking-tight text-text">My activity</h1>

      {m.error ? (
        <EmptyState icon={CloudOff} title="Couldn't load your activity" message={m.error} action={<Button variant="outline" onClick={m.retry}>Try again</Button>} />
      ) : m.isLoading || !m.profile ? (
        <SkeletonRegion label="Loading your activity" className="flex flex-col gap-3">
          <SkeletonCard className="flex-row items-center gap-3 px-4">
            <SkeletonCircle className="size-14" />
            <div className="flex min-w-0 flex-col gap-2">
              <SkeletonLine className="h-4 w-32" />
              <SkeletonLine className="h-3 w-48" />
            </div>
          </SkeletonCard>
          <div className="grid grid-cols-4 divide-x divide-border rounded-lg border border-border bg-surface">
            {[0, 1, 2, 3].map((i) => (
              <div key={i} className="flex flex-col gap-1.5 px-3 py-3">
                <SkeletonLine className="h-2.5 w-12" />
                <SkeletonLine className="h-5 w-8" />
              </div>
            ))}
          </div>
          <SkeletonCard className="gap-4 px-5 py-5">
            <SkeletonLine className="h-5 w-16" />
            <div className="flex flex-col gap-3">
              {[0, 1, 2].map((i) => (
                <div key={i} className="flex items-center gap-3">
                  <SkeletonLine className="h-3 w-12 shrink-0" />
                  <SkeletonLine className="h-3.5 w-full" />
                </div>
              ))}
            </div>
          </SkeletonCard>
          <SkeletonCard className="gap-3 px-5 py-5">
            <div className="flex items-center justify-between gap-2">
              <SkeletonLine className="h-5 w-28" />
              <SkeletonLine className="h-5 w-16 rounded-full" />
            </div>
            <SkeletonLine className="h-3 w-full" />
            <SkeletonPill className="h-14 w-full" />
          </SkeletonCard>
        </SkeletonRegion>
      ) : (
        <>
          <Card className="flex-row items-center gap-3 px-4">
            <Avatar size="lg">
              <AvatarFallback className="bg-primary font-semibold text-text-inverse">{m.profile.initials}</AvatarFallback>
            </Avatar>
            <div className="min-w-0">
              <p className="truncate text-base font-semibold text-text">{m.profile.name}</p>
              <p className="truncate text-sm text-text-subtle">{m.profile.line}</p>
            </div>
          </Card>

          <dl className="grid grid-cols-4 divide-x divide-border rounded-lg border border-border bg-surface">
            {m.stats.map((s) => (
              <div key={s.label} className="flex flex-col gap-0.5 px-3 py-3">
                <dt className="text-xs text-text-subtle">{s.label}</dt>
                <dd className={cn("text-xl font-semibold tabular-nums text-text", s.tone)}>{s.value}</dd>
              </div>
            ))}
          </dl>

          <MessageAlertsCard />

          <Card>
            <CardHeader>
              <CardTitle>Today</CardTitle>
            </CardHeader>
            <CardContent>
              {m.today.length === 0 ? (
                <EmptyCard icon={ClipboardList}>Nothing recorded yet today.</EmptyCard>
              ) : (
                <ol className="flex flex-col divide-y divide-border">
                  {m.today.map((e, i) => (
                    <li key={i} className="flex gap-3 py-2 text-sm">
                      <span className="w-16 shrink-0 tabular-nums text-text-subtlest">{e.time}</span>
                      <span className="text-text">{e.action}</span>
                    </li>
                  ))}
                </ol>
              )}
            </CardContent>
          </Card>

          <Card>
            <CardHeader className="flex flex-row items-center justify-between gap-2">
              <CardTitle>Offline queue</CardTitle>
              <Lozenge tone={m.queue.tone}>{m.queue.status}</Lozenge>
            </CardHeader>
            <CardContent className="flex flex-col gap-3">
              <p className="text-xs text-text-subtle">
                Anything recorded without signal is saved on this phone and sent automatically when the network returns.
              </p>
              {m.queue.items.length > 0 && (
                <ul className="flex flex-col divide-y divide-border rounded-md border border-border">
                  {m.queue.items.map((i) => (
                    <li key={i.id} className="flex items-center justify-between gap-3 px-3 py-2 text-sm">
                      <span className="min-w-0 truncate text-text">{i.label}</span>
                      <span className="shrink-0 text-xs text-text-subtlest">{i.at}</span>
                    </li>
                  ))}
                </ul>
              )}
              {m.queue.refused.length > 0 && (
                <div role="alert" className="flex flex-col gap-1.5 rounded-md border border-danger bg-danger-subtle px-3 py-2 text-sm text-danger-subtle-text">
                  <p className="font-medium">Couldn&apos;t be sent</p>
                  {m.queue.refused.map((i) => (
                    <div key={i.id} className="text-xs">
                      <p>{i.label}: {i.reason}</p>
                      {i.note && <p className="mt-1 whitespace-pre-wrap text-text">Your note: {i.note}</p>}
                    </div>
                  ))}
                  <Button variant="ghost" size="sm" className="self-start" onClick={m.queue.dismissRefused}>Dismiss</Button>
                </div>
              )}
              {m.queue.items.length > 0 && (
                <Button variant="outline" className="self-start" onClick={m.queue.sendNow} disabled={!m.queue.canSend}>
                  {m.queue.sending ? <Loader2 className="animate-spin" /> : <Send />}
                  {m.queue.sending ? "Sending…" : m.queue.offline ? "Waiting for signal" : "Send now"}
                </Button>
              )}
            </CardContent>
          </Card>

          <div className="flex flex-wrap gap-2">
            <ChangePasswordButton variant="outline">
              <KeyRound /> Change password
            </ChangePasswordButton>
            <Button variant="destructive" onClick={m.logout}>
              <LogOut /> Sign out
            </Button>
          </div>
        </>
      )}
    </div>
  );
}
