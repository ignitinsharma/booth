"use client";
import { useEffect } from "react";
import { DialogDescription, DialogTitle } from "@/components/ui/dialog";
import type { ModalProps } from "@/lib/modal-store";
import { useTaskDetail } from "../hooks/useTaskDetail";
import { TaskDetailContent } from "./TaskDetailContent";

/** Task detail content in the persistent modal host. */
export function TaskDetailDialog({ context, modalId, onBusyChange }: { context: ModalProps["taskDetail"]; modalId: number; onBusyChange: (state: { id: number; busy: boolean }) => void }) {
  const d = useTaskDetail(context.id);
  useEffect(() => { onBusyChange({ id: modalId, busy: d.busy }); }, [modalId, onBusyChange, d.busy]);
  return (
    <>
      <DialogTitle className="sr-only">Task detail</DialogTitle>
      <DialogDescription className="sr-only">Details, history and actions for this task</DialogDescription>
      <TaskDetailContent d={d} />
    </>
  );
}
