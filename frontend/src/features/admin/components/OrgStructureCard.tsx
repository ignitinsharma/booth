"use client";
import { Loader2, MapPinOff, Plus } from "lucide-react";
import { EmptyCard } from "@/components/shared/EmptyCard";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { useOrg } from "../hooks/useOrg";

type Props = { mode: "tenant" | "legacy"; o: ReturnType<typeof useOrg> };

export function OrgStructureCard({ mode, o }: Props) {
  const isTenant = mode === "tenant";

  return (
    <Card className="h-full">
      <CardHeader>
        <CardTitle>Structure</CardTitle>
      </CardHeader>
      <CardContent className="flex flex-1 flex-col gap-5">
        {isTenant ? (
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
          <span className="text-sm font-medium text-text">{isTenant ? "Constituency" : "Constituencies"}</span>
          {o.constituencies.length === 0 ? (
            <EmptyCard icon={MapPinOff}>
              {isTenant ? "No constituency is linked to this workspace." : "No constituencies yet. Add one to start importing booths."}
            </EmptyCard>
          ) : (
            <ul className="divide-y divide-border/60">
              {o.constituencies.map((c) => (
                <li key={c.id} className="flex items-center justify-between gap-4 py-2.5 text-sm">
                  <span className="truncate text-text">{c.name}</span>
                  <span className="shrink-0 rounded-full bg-neutral-subtle px-1.5 py-0.5 text-xs font-medium tabular-nums text-text-subtle">
                    {c.booths === 1 ? "1 booth" : `${c.booths} booths`}
                  </span>
                </li>
              ))}
            </ul>
          )}
        </div>

        {isTenant ? (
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
        <p className="mt-auto border-t border-border pt-4 text-xs text-text-subtle">
          Assign field people to booths on the People page. Supervisors see booths in their assigned constituencies.
        </p>
      </CardContent>
    </Card>
  );
}
