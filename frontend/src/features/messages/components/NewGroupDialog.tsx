"use client";

import { useEffect } from "react";
import { Loader2, X } from "lucide-react";
import { ConstituencyPicker } from "@/features/admin/components/ConstituencyPicker";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { SkeletonList } from "@/components/skeleton/SkeletonList";
import { useNewGroup } from "../hooks/useNewGroup";

export function NewGroupDialog({ modalId, onBusyChange }: { modalId: number; onBusyChange: (state: { id: number; busy: boolean }) => void }) {
  const g = useNewGroup(modalId);
  useEffect(() => { onBusyChange({ id: modalId, busy: g.isSaving }); }, [onBusyChange, modalId, g.isSaving]);

  return <>
    <DialogHeader>
      <DialogTitle>New group</DialogTitle>
      <DialogDescription>Choose a name and at least two people from your organisation.</DialogDescription>
    </DialogHeader>
    <form onSubmit={g.submit} noValidate className="flex min-w-0 flex-col gap-5" aria-busy={g.isSaving}>
      <div className="flex flex-col gap-2">
        <Label htmlFor="group-name">Group name</Label>
        <Input id="group-name" value={g.name} onChange={(event) => g.setName(event.target.value)} maxLength={60}
          aria-invalid={!!g.nameError} aria-describedby={g.nameError ? "group-name-error" : undefined} autoFocus />
        {g.nameError && <p id="group-name-error" role="alert" className="text-xs text-danger">{g.nameError}</p>}
      </div>
      <div className="flex flex-col gap-2">
        <Label htmlFor="group-search">Members · {g.selected.length} selected</Label>
        <Input id="group-search" value={g.search} onChange={(event) => g.setSearch(event.target.value)} placeholder="Search name, phone or role" />
        {g.isLoading ? <SkeletonList count={4} /> : g.loadError ? <p role="alert" className="text-sm text-danger">
          Couldn&apos;t load people. <Button type="button" variant="link" size="xs" onClick={g.retry}>Try again</Button>
        </p> : g.filtered.length ? <div className="max-h-52 overflow-y-auto rounded-lg border border-border p-3">
          <ConstituencyPicker constituencies={g.filtered.map((person) => ({ id: person.id, name: person.name }))}
            selected={g.selected} onToggle={g.toggle} />
        </div> : <p className="text-sm text-text-subtle">No people match your search.</p>}
        {g.chosen.length > 0 && <div className="flex flex-wrap gap-2" aria-label="Selected members">
          {g.chosen.map((person) => <Badge key={person.id} variant="outline" className="gap-1 rounded-full border-border bg-surface text-text">
            {person.name}
            <button type="button" aria-label={`Remove ${person.name}`} onClick={() => g.toggle(person.id)} className="rounded-full focus-visible:outline-2 focus-visible:outline-focus"><X size={12} /></button>
          </Badge>)}
        </div>}
        {g.membersError && <p role="alert" className="text-xs text-danger">{g.membersError}</p>}
      </div>
      <div className="flex justify-end gap-2">
        <Button type="button" variant="ghost" onClick={g.cancel} disabled={g.isSaving}>Cancel</Button>
        <Button type="submit" disabled={!g.canSave}>
          {g.isSaving && <Loader2 size={16} className="animate-spin" />}{g.isSaving ? "Creating…" : "Create group"}
        </Button>
      </div>
    </form>
  </>;
}
