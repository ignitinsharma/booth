"use client";
import { DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { ImportBody } from "./ImportBody";

/** Import workflow body rendered by the persistent modal host. */
export function ImportDialog({ modalId, onBusyChange }: { modalId: number; onBusyChange: (state: { id: number; busy: boolean }) => void }) {
  return (
    <>
      <DialogHeader>
        <DialogTitle>Import booths &amp; people</DialogTitle>
        <DialogDescription>Hundreds of booths should never be typed by hand.</DialogDescription>
      </DialogHeader>
      <ImportBody modalId={modalId} onBusyChange={onBusyChange} />
    </>
  );
}
