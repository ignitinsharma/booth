"use client";
import { DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import type { TaskContext } from "../task-options";
import { useTaskForm } from "../hooks/useTaskForm";
import { TaskForm } from "./TaskForm";
import { useEffect } from "react";

/** Create-task form body rendered by the persistent modal host. */
export function TaskFormDialog({ context, modalId, onBusyChange }: { context: TaskContext; modalId: number; onBusyChange: (state: { id: number; busy: boolean }) => void }) {
  const t = useTaskForm(context, modalId);
  useEffect(() => { onBusyChange({ id: modalId, busy: t.isSaving }); }, [onBusyChange, modalId, t.isSaving]);
  return (
    <>
        <DialogHeader>
          <DialogTitle>Create task</DialogTitle>
          <DialogDescription>{t.subtitle}</DialogDescription>
        </DialogHeader>
        <TaskForm t={t} />
    </>
  );
}
