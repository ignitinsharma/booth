"use client";
import { Building2, CloudOff, Link2, Loader2, MapPin, MapPinOff, Plus, ShieldAlert, UsersRound } from "lucide-react";
import { EmptyCard } from "@/components/shared/EmptyCard";
import { PageHeader } from "@/components/layout/PageHeader";
import { EmptyState } from "@/components/shared/EmptyState";
import { StatTile } from "@/components/shared/StatTile";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Skeleton } from "@/components/ui/skeleton";
import { useOrg } from "../hooks/useOrg";

function OrgSkeleton() {
  return (
    <div aria-busy aria-label="Loading organisation" className="flex flex-col gap-6">
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {[0, 1, 2, 3].map((i) => <Skeleton key={i} className="h-20 rounded-lg" />)}
      </div>
      <div className="grid grid-cols-1 items-start gap-4 lg:grid-cols-2">
        <Skeleton className="h-80 rounded-lg" />
        <Skeleton className="h-48 rounded-lg" />
      </div>
    </div>
  );
}

export function OrgScreen() {
  const o = useOrg();

  return (
    <div className="flex flex-col gap-6">
      <PageHeader eyebrow="Three levels, nothing else" title="Organisation" />

      {o.isForbidden ? (
        <EmptyState icon={ShieldAlert} title="Admins only" message="Ask an admin if you need to change the organisation." />
      ) : o.error ? (
        <EmptyState icon={CloudOff} title="Couldn't load the organisation" message={o.error} action={<Button variant="outline" onClick={o.retry}>Try again</Button>} />
      ) : o.isLoading || !o.totals ? (
        <OrgSkeleton />
      ) : (
        <>
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
            <StatTile label="Constituencies" value={o.totals.constituencies} icon={Building2} />
            <StatTile label="Booths" value={o.totals.booths} icon={MapPin} href="/booths" />
            <StatTile label="Field people" value={o.totals.people} icon={UsersRound} href="/people" />
            <StatTile label="Assignments" value={o.totals.assignments} icon={Link2} />
          </div>

          <div className="grid grid-cols-1 items-start gap-4 lg:grid-cols-2">
            <Card>
              <CardHeader>
                <CardTitle>Structure</CardTitle>
              </CardHeader>
              <CardContent className="flex flex-col gap-5">
                {o.isTenant ? (
                  <div className="flex flex-col gap-1">
                    <span className="text-sm font-medium text-text">Organisation name</span>
                    <p className="text-sm text-text">{o.name}</p>
                  </div>
                ) : (
                  <form onSubmit={o.submitRename} noValidate className="flex flex-col gap-2">
                    <Label htmlFor="org-name">Organisation name</Label>
                    <div className="flex items-center gap-2">
                      <Input id="org-name" maxLength={200} value={o.name} onChange={(e) => o.setName(e.target.value)} disabled={o.isRenaming} />
                      <Button type="submit" variant="outline" disabled={!o.canRename}>
                        {o.isRenaming && <Loader2 className="animate-spin" />}
                        {o.isRenaming ? "Saving…" : "Save"}
                      </Button>
                    </div>
                    {o.renameError && <p role="alert" className="text-sm text-danger">{o.renameError}</p>}
                  </form>
                )}

                <div className="flex flex-col gap-2">
                  <span className="text-sm font-medium text-text">{o.isTenant ? "Constituency" : "Constituencies"}</span>
                  {o.constituencies.length === 0 ? (
                    <EmptyCard icon={MapPinOff}>
                      {o.isTenant ? "No constituency is linked to this workspace." : "No constituencies yet. Add one to start importing booths."}
                    </EmptyCard>
                  ) : (
                    <ul className="divide-y divide-border/60">
                      {o.constituencies.map((c) => (
                        <li key={c.id} className="flex items-center justify-between gap-4 py-2.5 text-sm">
                          <span className="truncate text-text">{c.name}</span>
                          <span className="shrink-0 rounded-sm bg-neutral-subtle px-1.5 py-0.5 text-xs font-medium tabular-nums text-text-subtle">
                            {c.booths === 1 ? "1 booth" : `${c.booths} booths`}
                          </span>
                        </li>
                      ))}
                    </ul>
                  )}
                </div>

                {o.isTenant ? (
                  <p className="text-xs text-text-subtle">This workspace is limited to its single constituency. More cannot be added.</p>
                ) : (
                  <form onSubmit={o.submitAdd} noValidate className="flex flex-col gap-2">
                    <Label htmlFor="new-constituency">Add constituency</Label>
                    <div className="flex items-center gap-2">
                      <Input
                        id="new-constituency"
                        maxLength={200}
                        value={o.newName}
                        onChange={(e) => o.setNewName(e.target.value)}
                        placeholder="New constituency name"
                        disabled={o.isAdding}
                      />
                      <Button type="submit" disabled={!o.canAdd}>
                        {o.isAdding ? <Loader2 className="animate-spin" /> : <Plus />}
                        {o.isAdding ? "Adding…" : "Add"}
                      </Button>
                    </div>
                    {o.addError && <p role="alert" className="text-sm text-danger">{o.addError}</p>}
                  </form>
                )}
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <CardTitle>How the model works</CardTitle>
              </CardHeader>
              <CardContent className="flex flex-col gap-3 text-sm text-text-subtle">
                <p>
                  A person and a booth are linked by an assignment, and a person can hold as many assignments as needed. Booth number is unique
                  within a constituency and is the identifier used everywhere.
                </p>
                <p>Leaders see the booths of the constituencies they are given on the People page. Field people see only the booths they are assigned to.</p>
              </CardContent>
            </Card>
          </div>
        </>
      )}
    </div>
  );
}
