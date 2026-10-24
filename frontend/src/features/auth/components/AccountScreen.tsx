"use client";
import { KeyRound, MapPinOff } from "lucide-react";
import { EmptyCard } from "@/components/shared/EmptyCard";
import { IdentitySkeleton } from "@/components/shared/FormSkeletons";
import { PageHeader } from "@/components/layout/PageHeader";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { ChangePasswordButton } from "./ChangePasswordButton";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Lozenge } from "@/components/ui/lozenge";
import { Skeleton } from "@/components/ui/skeleton";
import { useMe } from "../hooks/useMe";
import { ROLE_LABEL } from "../types";

/** Staff "My account" page: who you are signed in as, your role and your assigned booths. */
export function AccountScreen() {
  const { me, isLoading } = useMe();

  if (isLoading || !me) {
    return (
      <div aria-busy aria-label="Loading your account" className="flex flex-col gap-6">
        <PageHeader eyebrow="Account" title="My account" />
        <div className="grid gap-4 md:grid-cols-2">
          <Card>
            <CardHeader><CardTitle>Details</CardTitle></CardHeader>
            <CardContent className="flex items-start gap-4" aria-hidden="true">
              <IdentitySkeleton />
              <div className="flex flex-1 flex-col gap-3">
                {Array.from({ length: 4 }, (_, i) => <div key={i} className="flex gap-4"><Skeleton className="h-4 w-16" /><Skeleton className="h-4 w-28" /></div>)}
              </div>
            </CardContent>
          </Card>
          <Card>
            <CardHeader><CardTitle>Assigned booths</CardTitle></CardHeader>
            <CardContent aria-hidden="true" className="flex flex-wrap gap-2">
              <Skeleton className="h-6 w-20 rounded-full" /><Skeleton className="h-6 w-20 rounded-full" /><Skeleton className="h-6 w-20 rounded-full" />
            </CardContent>
          </Card>
        </div>
      </div>
    );
  }

  const initials = me.name.split(" ").slice(0, 2).map((part) => part[0]).join("").toUpperCase();

  return (
    <div className="flex flex-col gap-6">
      <PageHeader
        eyebrow="Account"
        title="My account"
        actions={
          <ChangePasswordButton variant="outline">
            <KeyRound /> Change password
          </ChangePasswordButton>
        }
      />

      <div className="grid gap-4 md:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle>Details</CardTitle>
          </CardHeader>
          <CardContent className="flex items-start gap-4">
            <Avatar size="lg">
              <AvatarFallback className="bg-primary font-semibold text-text-inverse">{initials}</AvatarFallback>
            </Avatar>
            <dl className="grid min-w-0 flex-1 grid-cols-[auto_1fr] gap-x-4 gap-y-2 text-sm">
              <dt className="text-text-subtle">Name</dt>
              <dd className="truncate text-text">{me.name}</dd>
              <dt className="text-text-subtle">Phone</dt>
              <dd className="tabular-nums text-text">{me.phone}</dd>
              <dt className="text-text-subtle">Role</dt>
              <dd>
                <Lozenge tone="info">{ROLE_LABEL[me.role]}</Lozenge>
              </dd>
              <dt className="text-text-subtle">Campaign</dt>
              <dd className="truncate text-text">{me.campaign}</dd>
            </dl>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Assigned booths</CardTitle>
          </CardHeader>
          <CardContent>
            {me.booths.length === 0 ? (
              <EmptyCard icon={MapPinOff}>No booths are assigned to you directly.</EmptyCard>
            ) : (
              <ul className="flex flex-wrap gap-2">
                {me.booths.map((number) => (
                  <li key={number}>
                    <Lozenge tone="neutral">Booth {number}</Lozenge>
                  </li>
                ))}
              </ul>
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
