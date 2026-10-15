"use client";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { useTaskForm } from "../hooks/useTaskForm";
import { TaskForm } from "./TaskForm";

/** Create-task form in a modal over the current page (opened by client-side links to /tasks/new). */
export function TaskFormDialog() {
  const t = useTaskForm();
  return (
    // closing = going back to the page underneath; ignored while saving
    <Dialog open onOpenChange={(open) => !open && !t.isSaving && t.cancel()}>
      <DialogContent className="sm:max-w-2xl">
        <DialogHeader>
          <DialogTitle>Create task</DialogTitle>
          <DialogDescription>{t.subtitle}</DialogDescription>
        </DialogHeader>
        <TaskForm t={t} />
      </DialogContent>
    </Dialog>
  );
}
