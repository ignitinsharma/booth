"use client";
import { useCallback, useEffect, useState } from "react";
import { ConfirmDialog } from "@/components/shared/ConfirmDialog";
import { DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { useModalStore } from "@/lib/modal-store";
import { useDailyUpdate } from "../hooks/useDailyUpdate";
import { DailyUpdateForm } from "./DailyUpdateForm";

/** Daily update content in the persistent modal host. */
export function DailyUpdateDialog({ modalId, onBusyChange, onCloseGuardChange }: {
  modalId: number;
  onBusyChange: (state: { id: number; busy: boolean }) => void;
  onCloseGuardChange: (guard: { id: number; request: () => void } | null) => void;
}) {
  const close = useModalStore((s) => s.close);
  const d = useDailyUpdate();
  const [confirmOpen, setConfirmOpen] = useState(false);
  const requestClose = useCallback(() => {
    if (d.isBusy) return;
    if (d.isDirty) setConfirmOpen(true);
    else close(modalId);
  }, [close, d.isBusy, d.isDirty, modalId]);
  useEffect(() => { onBusyChange({ id: modalId, busy: d.isBusy }); }, [modalId, onBusyChange, d.isBusy]);
  useEffect(() => {
    onCloseGuardChange({ id: modalId, request: requestClose });
    return () => onCloseGuardChange(null);
  }, [modalId, onCloseGuardChange, requestClose]);
  return (
    <>
      <DialogHeader>
        <DialogTitle>Daily update</DialogTitle>
        <DialogDescription>{d.date || "Tell your leader what you did today"}</DialogDescription>
      </DialogHeader>
      <DailyUpdateForm d={d} onCancel={requestClose} />
      <ConfirmDialog open={confirmOpen} onOpenChange={setConfirmOpen}
        title="Discard your daily update?" description="Your unsaved notes and household count will be lost."
        confirmLabel="Discard changes" destructive onConfirm={() => close(modalId)} />
    </>
  );
}
