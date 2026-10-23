"use client";
import {
  ClipboardList,
  CloudOff,
  KeyRound,
  Loader2,
  LogOut,
  Send,
} from "lucide-react";
import { EmptyState } from "@/components/shared/EmptyState";
import { PageContainer } from "@/components/layout/PageContainer";
import { PageHeader } from "@/components/layout/PageHeader";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";
import { ChangePasswordButton } from "@/features/auth/components/ChangePasswordButton";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Lozenge } from "@/components/ui/lozenge";
import { Skeleton } from "@/components/ui/skeleton";
import { cn } from "@/lib/utils";
import { useFieldMe } from "../hooks/useFieldMe";

export function FieldMeScreen() {
  const m = useFieldMe();
  return (
    <PageContainer>
      <PageHeader
        title="My activity"
        description="Your recent work and offline updates."
      />

      {m.error ? (
        <EmptyState
          icon={CloudOff}
          title="Couldn't load your activity"
          description={m.error}
          action={
            <Button variant="outline" onClick={m.retry}>
              Try again
            </Button>
          }
        />
      ) : m.isLoading || !m.profile ? (
        <div
          aria-busy
          aria-label="Loading your activity"
          className="flex flex-col gap-3"
        >
          <Skeleton className="h-20 rounded-lg" />
          <Skeleton className="h-20 rounded-lg" />
          <Skeleton className="h-40 rounded-lg" />
        </div>
      ) : (
        <>
          <Card className="flex-row items-center gap-3 px-4">
            <Avatar size="lg">
              <AvatarFallback className="bg-primary font-semibold text-text-inverse">
                {m.profile.initials}
              </AvatarFallback>
            </Avatar>
            <div className="min-w-0">
              <p className="truncate text-base font-semibold text-text">
                {m.profile.name}
              </p>
              <p className="truncate text-sm text-text-subtle">
                {m.profile.line}
              </p>
            </div>
          </Card>

          <dl className="grid grid-cols-4 divide-x divide-border rounded-lg border border-border bg-surface">
            {m.stats.map((s) => (
              <div key={s.label} className="flex flex-col gap-0.5 px-3 py-3">
                <dt className="text-xs text-text-subtle">{s.label}</dt>
                <dd
                  className={cn(
                    "text-xl font-semibold tabular-nums text-text",
                    s.tone,
                  )}
                >
                  {s.value}
                </dd>
              </div>
            ))}
          </dl>

          <Card>
            <CardHeader>
              <CardTitle>Today</CardTitle>
            </CardHeader>
            <CardContent>
              {m.today.length === 0 ? (
                <EmptyState
                  size="compact"
                  icon={ClipboardList}
                  title="Nothing recorded yet today."
                />
              ) : (
                <ol className="flex flex-col divide-y divide-border">
                  {m.today.map((e, i) => (
                    <li key={i} className="flex gap-3 py-2 text-sm">
                      <span className="w-16 shrink-0 tabular-nums text-text-subtlest">
                        {e.time}
                      </span>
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
                Anything recorded without signal is saved on this phone and sent
                automatically when the network returns.
              </p>
              {m.queue.items.length > 0 && (
                <ul className="flex flex-col divide-y divide-border rounded-md border border-border">
                  {m.queue.items.map((i) => (
                    <li
                      key={i.id}
                      className="flex items-center justify-between gap-3 px-3 py-2 text-sm"
                    >
                      <span className="min-w-0 truncate text-text">
                        {i.label}
                      </span>
                      <span className="shrink-0 text-xs text-text-subtlest">
                        {i.at}
                      </span>
                    </li>
                  ))}
                </ul>
              )}
              {m.queue.refused.length > 0 && (
                <div
                  role="alert"
                  className="flex flex-col gap-1.5 rounded-md border border-danger bg-danger-subtle px-3 py-2 text-sm text-danger-subtle-text"
                >
                  <p className="font-medium">Couldn&apos;t be sent</p>
                  {m.queue.refused.map((i) => (
                    <p key={i.id} className="text-xs">
                      {i.label}: {i.reason}
                    </p>
                  ))}
                  <Button
                    variant="ghost"
                    size="sm"
                    className="self-start"
                    onClick={m.queue.dismissRefused}
                  >
                    Dismiss
                  </Button>
                </div>
              )}
              {m.queue.items.length > 0 && (
                <Button
                  variant="outline"
                  className="self-start"
                  onClick={m.queue.sendNow}
                  disabled={!m.queue.canSend}
                >
                  {m.queue.sending ? (
                    <Loader2 className="animate-spin" />
                  ) : (
                    <Send />
                  )}
                  {m.queue.sending
                    ? "Sending…"
                    : m.queue.offline
                      ? "Waiting for signal"
                      : "Send now"}
                </Button>
              )}
            </CardContent>
          </Card>

          <div className="flex flex-wrap gap-2">
            <ChangePasswordButton variant="outline">
              <KeyRound /> Change password
            </ChangePasswordButton>
            <Button variant="ghost" className="bg-red-500 text-white hover:bg-red-600 hover:text-white" onClick={m.logout}>
              <LogOut /> Sign out
            </Button>
          </div>
        </>
      )}
    </PageContainer>
  );
}
