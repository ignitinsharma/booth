"use client";
import { useCloseRouteModal } from "@/components/shared/RouteModalNavigation";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { useDailyUpdate } from "../hooks/useDailyUpdate";
import { DailyUpdateForm } from "./DailyUpdateForm";

/** Daily update in a modal over the current page (opened by client-side links to /user/daily). */
export function DailyUpdateDialog() {
  const close = useCloseRouteModal("/user");
  const d = useDailyUpdate({
    // saved: close. A "problem" answer needs the report form, which the Home page offers one tap away
    onDone: close,
  });
  return (
    // closing = going back to the page underneath; ignored while saving or switching booth
    <Dialog open onOpenChange={(open) => !open && !d.isBusy && close()}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Daily update</DialogTitle>
          <DialogDescription>{d.date || "Tell your leader what you did today"}</DialogDescription>
        </DialogHeader>
        <DailyUpdateForm d={d} />
      </DialogContent>
    </Dialog>
  );
}
