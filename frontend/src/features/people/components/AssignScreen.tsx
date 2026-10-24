"use client";
import { CloudOff } from "lucide-react";
import { PageHeader } from "@/components/layout/PageHeader";
import { BoothChipPicker } from "@/components/shared/BoothChipPicker";
import { EmptyState } from "@/components/shared/EmptyState";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { ChoiceGroup } from "@/components/ui/choice-group";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Skeleton } from "@/components/ui/skeleton";
import { CONTACT_OPTIONS, useAssignForm } from "../hooks/useAssignForm";
import { TempPasswordDialog } from "@/components/shared/TempPasswordDialog";

export function AssignScreen() {
  const f = useAssignForm();

  if (f.loadError) {
    return (
      <EmptyState
        icon={CloudOff}
        title="Couldn't load booths and people"
        message={f.loadError}
        action={<Button variant="outline" onClick={f.retry}>Try again</Button>}
      />
    );
  }

  return (
    <div className="flex flex-col gap-6">
      <PageHeader eyebrow="Pick a person, then tick every booth they cover" title={f.heading} />

      {f.isLoading ? (
        <Card aria-busy="true" aria-label="Loading assignment options" className="max-w-3xl px-6">
          <div aria-hidden="true" className="flex flex-col gap-6">
            <div className="flex flex-col gap-2">
              <Skeleton className="h-4 w-16" />
              <Skeleton className="h-10 w-full" />
            </div>
            <div className="flex flex-col gap-3">
              <Skeleton className="h-4 w-32" />
              <div className="flex flex-wrap gap-2">
                {["w-20", "w-24", "w-16", "w-24", "w-20", "w-16"].map((width, i) => (
                  <Skeleton key={i} className={`h-8 ${width}`} />
                ))}
              </div>
              <Skeleton className="h-3 w-44 max-w-full" />
            </div>
            <div className="flex flex-col gap-3">
              <Skeleton className="h-4 w-32" />
              <div className="flex flex-wrap gap-3">
                <Skeleton className="h-10 w-36" />
                <Skeleton className="h-10 w-36" />
              </div>
            </div>
            <Skeleton className="h-3 w-2/3" />
            <div className="flex justify-end gap-3">
              <Skeleton className="h-10 w-20" />
              <Skeleton className="h-10 w-36" />
            </div>
          </div>
        </Card>
      ) : (
        <Card className="max-w-3xl px-6">
          <form onSubmit={f.submit} className="flex flex-col gap-6" noValidate>
            <div className="flex flex-col gap-2">
              <Label htmlFor="person">Person</Label>
              <Select items={f.personItems} value={f.personId} onValueChange={(v) => f.setPerson(v as string | null)}>
                <SelectTrigger id="person" className="w-full">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {f.personItems.map((o) => (
                    <SelectItem key={o.value} value={o.value}>
                      {o.label}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            {f.isNew && (
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div className="flex flex-col gap-2">
                  <Label htmlFor="new-name">Name</Label>
                  <Input id="new-name" value={f.newName} onChange={(e) => f.setNewName(e.target.value)} placeholder="Harpreet Singh" autoComplete="off" />
                </div>
                <div className="flex flex-col gap-2">
                  <Label htmlFor="new-phone">Phone</Label>
                  <Input
                    id="new-phone"
                    type="tel"
                    inputMode="numeric"
                    value={f.newPhone}
                    onChange={(e) => f.setNewPhone(e.target.value)}
                    placeholder="98140 12345"
                    autoComplete="off"
                  />
                </div>
              </div>
            )}

            <BoothChipPicker
              booths={f.booths}
              summary={f.selectedSummary}
              onToggle={f.toggleBooth}
              shortcuts={[
                { label: "Select all uncovered", onClick: f.selectUncovered },
                { label: "Clear", onClick: f.clearBooths },
              ]}
              legend="Dashed = nobody assigned yet"
            />

            <div className="flex flex-col gap-2">
              <span className="text-sm font-medium text-text">Point of contact</span>
              <ChoiceGroup label="Point of contact" items={CONTACT_OPTIONS} value={f.contact} onChange={f.setContact} />
            </div>

            <p className="text-xs text-text-subtlest">The booths appear on their phone immediately, each with its own task list and daily update.</p>

            <div className="flex flex-col-reverse items-stretch gap-3 sm:flex-row sm:items-center sm:justify-end">
              {f.saveError && <p role="alert" className="text-sm text-danger sm:mr-auto">{f.saveError}</p>}
              <Button type="button" variant="ghost" onClick={f.cancel}>
                Cancel
              </Button>
              <Button type="submit" disabled={!f.canSave}>
                {f.isSaving ? "Saving…" : "Save assignment"}
              </Button>
            </div>
          </form>
        </Card>
      )}

      <TempPasswordDialog
        personName={f.created?.name ?? ""}
        phone={f.created?.phone}
        password={f.created?.temp_password ?? null}
        copied={f.copied}
        onCopy={f.copyPassword}
        onClose={f.finishCreated}
      />
    </div>
  );
}
