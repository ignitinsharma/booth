"use client";
import { useCloseRouteModal } from "@/components/shared/RouteModalNavigation";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { useReportIssue } from "../hooks/useReportIssue";
import { ReportIssueForm } from "./ReportIssueForm";

/** Report an issue in a modal over the current page (opened by client-side links to /user/report). */
export function ReportIssueDialog() {
  const close = useCloseRouteModal("/user");
  const r = useReportIssue();
  return (
    // closing = going back to the page underneath; ignored while sending
    <Dialog open onOpenChange={(open) => !open && !r.isSending && close()}>
      <DialogContent size="lg">
        <DialogHeader>
          <DialogTitle>Report something</DialogTitle>
          <DialogDescription>Your leader sees this immediately</DialogDescription>
        </DialogHeader>
        <ReportIssueForm r={r} />
      </DialogContent>
    </Dialog>
  );
}
