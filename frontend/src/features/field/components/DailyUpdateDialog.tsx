"use client";
import { useRouter } from "next/navigation";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { useDailyUpdate } from "../hooks/useDailyUpdate";
import { DailyUpdateForm } from "./DailyUpdateForm";

/** Daily update in a modal over the current page (opened by client-side links to /user/daily). */
export function DailyUpdateDialog() {
  const router = useRouter();
  const close = () => router.back();
  const d = useDailyUpdate({
    // close first, then go on to the report form (from the page underneath, so it opens in its own modal too)
    onDone: ({ problem }) => {
      close();
      if (problem === "yes") window.setTimeout(() => router.push("/user/report"), 0);
    },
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
