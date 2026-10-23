"use client";
import { useEffect } from "react";
import { DialogDescription, DialogTitle } from "@/components/ui/dialog";
import type { ModalProps } from "@/lib/modal-store";
import { useFieldTask } from "../hooks/useFieldTask";
import { FieldTaskContent } from "./FieldTaskContent";

/** Field task detail content in the persistent modal host. */
export function TaskDialog({ context, modalId, onBusyChange, onCompleted }: { context: ModalProps["fieldTaskDetail"]; modalId: number; onBusyChange: (state: { id: number; busy: boolean }) => void; onCompleted: () => void }) {
  const f = useFieldTask(context.id, onCompleted);
  useEffect(() => { onBusyChange({ id: modalId, busy: f.isBusy }); }, [modalId, onBusyChange, f.isBusy]);
  return (
    <>
      <DialogTitle className="sr-only">Task detail</DialogTitle>
      <DialogDescription className="sr-only">Details and actions for this task</DialogDescription>
      <FieldTaskContent f={f} />
    </>
  );
}
