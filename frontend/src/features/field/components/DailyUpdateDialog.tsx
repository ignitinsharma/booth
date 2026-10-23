"use client";
import { useEffect } from "react";
import { DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { useModalStore } from "@/lib/modal-store";
import { useDailyUpdate } from "../hooks/useDailyUpdate";
import { DailyUpdateForm } from "./DailyUpdateForm";

/** Daily update content in the persistent modal host. */
export function DailyUpdateDialog({ modalId, onBusyChange }: { modalId: number; onBusyChange: (state: { id: number; busy: boolean }) => void }) {
  const close = useModalStore((s) => s.close);
  const d = useDailyUpdate({ onDone: () => close(modalId) });
  useEffect(() => { onBusyChange({ id: modalId, busy: d.isBusy }); }, [modalId, onBusyChange, d.isBusy]);
  return (
    <>
      <DialogHeader>
        <DialogTitle>Daily update</DialogTitle>
        <DialogDescription>{d.date || "Tell your leader what you did today"}</DialogDescription>
      </DialogHeader>
      <DailyUpdateForm d={d} onCancel={() => close(modalId)} />
    </>
  );
}
