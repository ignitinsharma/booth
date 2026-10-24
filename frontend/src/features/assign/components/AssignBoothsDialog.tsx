"use client";

import { useCallback, useState } from "react";
import { Loader2, X } from "lucide-react";
import { ConfirmDialog } from "@/components/shared/ConfirmDialog";
import { TempPasswordDialog } from "@/components/shared/TempPasswordDialog";
import { Button } from "@/components/ui/button";
import {
  Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle,
} from "@/components/ui/dialog";
import { toastManager } from "@/components/ui/ToastProvider";
import { useAssignForm } from "@/features/people/hooks/useAssignForm";
import type { AssignResult } from "@/features/people/types";
import { useAssignStore, type AssignOpenOptions } from "../store";
import { AssignForm } from "./AssignForm";
import { BoothPanel } from "./BoothPanel";

type CreatedPerson = { name: string; phone: string; password: string; copied: boolean };

function AssignDialogContent({ options, onSaved, successClosing }: { options: AssignOpenOptions; onSaved: (result: AssignResult, name: string, phone: string) => void; successClosing: boolean }) {
  const close = useAssignStore((state) => state.close);
  const [discardOpen, setDiscardOpen] = useState(false);
  const f = useAssignForm(options, onSaved);
  const requestClose = () => {
    if (f.isSaving || successClosing) return;
    if (f.isDirty) setDiscardOpen(true);
    else close();
  };
  const name = f.isNew ? f.newName.trim() : f.person?.name;

  return (
    <>
      <Dialog modal open={!successClosing} onOpenChange={(open) => { if (!open && !successClosing) requestClose(); }}>
        <DialogContent
          size="2xl"
          viewportCentered
          showCloseButton={false}
          aria-modal="true"
          className="assign-dialog flex! h-dvh! max-h-dvh! w-screen! max-w-none! flex-col! gap-0! overflow-hidden! rounded-none! bg-background! p-0! shadow-none! lg:h-[90dvh]! lg:max-h-[90dvh]! lg:w-[95vw]! lg:max-w-6xl! lg:rounded-2xl!"
        >
          <form onSubmit={f.submit} className="flex min-h-0 flex-1 flex-col" noValidate>
            <DialogHeader className="relative shrink-0 gap-1 border-b border-border bg-surface px-4 py-4 pr-14 lg:px-6">
              <DialogTitle className="text-xl font-semibold text-text">Assign to booths</DialogTitle>
              <DialogDescription>Pick a person, then tick every booth they cover</DialogDescription>
              <Button type="button" variant="ghost" size="icon" aria-label="Close assignment dialog" onClick={requestClose} disabled={successClosing} className="absolute top-3 right-3">
                <X size={20} />
              </Button>
            </DialogHeader>

            {f.loadError ? (
              <div className="flex min-h-0 flex-1 flex-col items-center justify-center gap-3 p-6">
                <p role="alert" className="text-sm text-danger">Couldn&apos;t load booths and people: {f.loadError}</p>
                <Button type="button" variant="outline" onClick={f.retry}>Try again</Button>
              </div>
            ) : f.isLoading ? (
              <div className="flex min-h-0 flex-1 items-center justify-center text-sm text-text-subtle" role="status">Loading booths and people…</div>
            ) : (
              <div className="grid min-h-0 flex-1 grid-rows-[minmax(0,1fr)_50dvh] gap-4 p-4 lg:grid-cols-[22rem_minmax(0,1fr)] lg:grid-rows-1 lg:gap-6 lg:p-6">
                <AssignForm
                  personItems={f.personItems}
                  personId={f.personId}
                  onPersonChange={f.setPerson}
                  isNew={f.isNew}
                  name={f.newName}
                  phone={f.newPhone}
                  existingName={f.person?.name}
                  existingPhone={f.person?.phone}
                  onNameChange={f.setNewName}
                  onPhoneChange={f.setNewPhone}
                  contact={f.contact}
                  onContactChange={f.setContact}
                />
                <BoothPanel
                  booths={f.booths}
                  selected={f.selected}
                  baseline={f.baseline}
                  ownerNames={f.ownerNames}
                  personId={f.person?.id}
                  selectedCount={f.selectedCount}
                  onToggle={f.toggleBooth}
                  onSelect={f.selectBooths}
                  onClear={f.clearBooths}
                />
              </div>
            )}

            <DialogFooter className="shrink-0 items-center gap-3 border-t border-border bg-surface px-4 py-3 lg:px-6">
              <p className="min-w-0 flex-1 text-xs text-text-subtle sm:text-left" aria-live="polite">
                {name ? `${f.selectedCount} booth${f.selectedCount === 1 ? "" : "s"} will be assigned to ${name}` : `${f.selectedCount} booth${f.selectedCount === 1 ? "" : "s"} selected`}
              </p>
              {f.saveError && <p role="alert" className="text-sm text-danger">{f.saveError}</p>}
              <Button type="button" variant="ghost" onClick={requestClose} disabled={f.isSaving || successClosing}>Cancel</Button>
              <Button type="submit" disabled={!f.canSave || successClosing}>
                {f.isSaving && <Loader2 size={16} className="animate-spin" aria-hidden />}
                {f.isSaving ? "Saving…" : "Save assignment"}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
      <ConfirmDialog
        open={discardOpen}
        onOpenChange={setDiscardOpen}
        title="Discard changes?"
        description="Your assignment changes will be lost."
        confirmLabel="Discard changes"
        onConfirm={close}
        destructive
      />
    </>
  );
}

export function AssignBoothsDialog() {
  const isOpen = useAssignStore((state) => state.isOpen);
  const initialPersonId = useAssignStore((state) => state.initialPersonId);
  const initialBoothIds = useAssignStore((state) => state.initialBoothIds);
  const close = useAssignStore((state) => state.close);
  const [created, setCreated] = useState<CreatedPerson | null>(null);
  const [successClosing, setSuccessClosing] = useState(false);
  const onSaved = useCallback((result: AssignResult, name: string, phone: string) => {
    setSuccessClosing(true);
    toastManager.add({ title: "Assignment saved", description: `${result.booths.length} booth${result.booths.length === 1 ? "" : "s"} assigned.`, type: "success" });
    window.setTimeout(() => {
      close();
      setSuccessClosing(false);
      if (result.temp_password) setCreated({ name, phone, password: result.temp_password, copied: false });
    }, 150);
  }, [close]);

  return (
    <>
      {isOpen && <AssignDialogContent options={{ initialPersonId, initialBoothIds }} onSaved={onSaved} successClosing={successClosing} />}
      <TempPasswordDialog
        personName={created?.name ?? ""}
        phone={created?.phone}
        password={created?.password ?? null}
        copied={created?.copied ?? false}
        onCopy={async () => {
          if (!created) return;
          try { await navigator.clipboard.writeText(created.password); setCreated({ ...created, copied: true }); }
          catch { /* The password remains visible for manual copying. */ }
        }}
        onClose={() => setCreated(null)}
      />
    </>
  );
}
