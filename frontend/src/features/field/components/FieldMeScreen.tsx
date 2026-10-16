"use client";
import Link from "next/link";
import { CloudOff, KeyRound, LogOut } from "lucide-react";
import { EmptyState } from "@/components/shared/EmptyState";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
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
        <div aria-busy aria-label="Loading your activity" className="flex flex-col gap-3">
          <Skeleton className="h-20 rounded-lg" />
          <Skeleton className="h-20 rounded-lg" />
          <Skeleton className="h-40 rounded-lg" />
        </div>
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

          <Card>
            <CardHeader>
              <CardTitle>Today</CardTitle>
            </CardHeader>
            <CardContent>
              {m.today.length === 0 ? (
                <p className="text-sm text-text-subtle">Nothing recorded yet today.</p>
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

          <div className="flex flex-wrap gap-2">
            <Button variant="outline" nativeButton={false} render={<Link href="/m/password" />}>
              <KeyRound /> Change password
            </Button>
            <Button variant="ghost" onClick={m.logout}>
              <LogOut /> Sign out
            </Button>
          </div>
        </>
      )}
    </div>
  );
}
