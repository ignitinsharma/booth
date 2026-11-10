"use client";
import { useEffect } from "react";
import { DialogDescription, DialogTitle } from "@/components/ui/dialog";
import type { ModalProps } from "@/lib/modal-store";
import { useTaskDetail } from "../hooks/useTaskDetail";
import { useFieldTask } from "@/features/field/hooks/useFieldTask";
import { TaskDetailContent } from "./TaskDetailContent";

/** Task detail content in the persistent modal host. */
export function TaskDetailDialog({ context, modalId, onBusyChange }: { context: ModalProps["taskDetail"]; modalId: number; onBusyChange: (state: { id: number; busy: boolean }) => void }) {
  const d = useTaskDetail(context.id);
  const workflow = useFieldTask(context.id, () => {}, "admin");
  useEffect(() => { onBusyChange({ id: modalId, busy: d.busy || (d.isAdmin && workflow.isBusy) }); }, [modalId, onBusyChange, d.busy, d.isAdmin, workflow.isBusy]);
  return (
    <>
      <DialogTitle className="sr-only">Task detail</DialogTitle>
      <DialogDescription className="sr-only">Details, history and actions for this task</DialogDescription>
      <TaskDetailContent d={d} workflow={d.isAdmin ? workflow : undefined} />
    </>
  );
}
