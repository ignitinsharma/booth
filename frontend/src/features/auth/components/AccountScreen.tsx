"use client";
import { KeyRound, MapPinOff } from "lucide-react";
import { EmptyCard } from "@/components/shared/EmptyCard";
import { MessageAlertsCard } from "@/components/shared/MessageAlertsCard";
import { PageHeader } from "@/components/layout/PageHeader";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { ChangePasswordButton } from "./ChangePasswordButton";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Lozenge } from "@/components/ui/lozenge";
import { SkeletonDetail } from "@/components/skeleton/SkeletonDetail";
import { SkeletonRegion } from "@/components/skeleton/SkeletonRegion";
import { useMe } from "../hooks/useMe";
import { ROLE_LABEL } from "../types";

function maskEmail(email: string) {
  const [localPart, ...domainParts] = email.split("@");
  const domain = domainParts.join("@");
  if (!domain) return email;
  const prefixLength = Math.min(3, Math.ceil(Math.max(localPart.length - 1, 0) / 2));
  const suffixLength = Math.min(4, Math.max(localPart.length - prefixLength - 1, 0));
  const maskedLength = localPart.length - prefixLength - suffixLength;
  return `${localPart.slice(0, prefixLength)}${"•".repeat(maskedLength)}${localPart.slice(localPart.length - suffixLength)}@${domain}`;
}

function maskPhone(phone: string | null) {
  if (!phone || phone.includes("•") || phone.includes("*")) return phone;
  const visibleLength = Math.max(phone.length - 1, 0);
  const prefixLength = Math.min(3, Math.ceil(visibleLength / 2));
  const suffixLength = Math.min(2, Math.floor(visibleLength / 2));
  const maskedLength = phone.length - prefixLength - suffixLength;
  return `${phone.slice(0, prefixLength)}${"•".repeat(maskedLength)}${phone.slice(phone.length - suffixLength)}`;
}

/** Staff "My account" page: who you are signed in as, your role and your assigned booths. */
export function AccountScreen() {
  const { me, isLoading } = useMe();

  if (isLoading || !me) {
    return (
      <SkeletonRegion label="Loading your account" className="flex flex-col gap-6">
        <PageHeader eyebrow="Account" title="My account" description="Loading your account" />
        <SkeletonDetail cards={2} rows={4} />
      </SkeletonRegion>
    );
  }

  const initials = me.name.split(" ").slice(0, 2).map((part) => part[0]).join("").toUpperCase();
  const maskedPhone = maskPhone(me.phone);
  const maskedEmail = me.email ? maskEmail(me.email) : null;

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
              <dd className="tabular-nums text-text">{maskedPhone}</dd>
              {maskedEmail && (
                <>
                  <dt className="text-text-subtle">Email</dt>
                  <dd className="truncate text-text" title={maskedEmail}>{maskedEmail}</dd>
                </>
              )}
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

      <MessageAlertsCard />
    </div>
  );
}
