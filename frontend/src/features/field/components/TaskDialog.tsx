"use client";
import { useCloseRouteModal } from "@/components/shared/RouteModalNavigation";
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog";
import { useFieldTask } from "../hooks/useFieldTask";
import { FieldTaskContent } from "./FieldTaskContent";

/** Task detail in a modal over the page (opened by client-side links to /user/tasks/<id>). */
export function TaskDialog() {
  const close = useCloseRouteModal("/user/tasks");
  const f = useFieldTask();
  return (
    // closing = going back to the page underneath
    <Dialog open onOpenChange={(open) => !open && close()}>
      <DialogContent size="xl" className="pt-12">
        <DialogTitle className="sr-only">Task detail</DialogTitle>
        <DialogDescription className="sr-only">Details and actions for this task</DialogDescription>
        <FieldTaskContent f={f} />
      </DialogContent>
    </Dialog>
  );
}
