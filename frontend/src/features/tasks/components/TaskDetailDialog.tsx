"use client";
import { useCloseRouteModal } from "@/components/shared/RouteModalNavigation";
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog";
import { useTaskDetail } from "../hooks/useTaskDetail";
import { TaskDetailContent } from "./TaskDetailContent";

/** Task detail in a modal over the page (opened by client-side links to /tasks/<id>). */
export function TaskDetailDialog() {
  const close = useCloseRouteModal("/tasks");
  const d = useTaskDetail();
  return (
    <Dialog open onOpenChange={(open) => !open && close()}>
      <DialogContent size="xl" className="pt-12">
        <DialogTitle className="sr-only">Task detail</DialogTitle>
        <DialogDescription className="sr-only">Details, history and actions for this task</DialogDescription>
        <TaskDetailContent d={d} />
      </DialogContent>
    </Dialog>
  );
}
