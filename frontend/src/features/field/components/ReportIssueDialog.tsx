"use client";
import { useEffect } from "react";
import { DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { useModalStore, type ModalProps } from "@/lib/modal-store";
import { useReportIssue } from "../hooks/useReportIssue";
import { ReportIssueForm } from "./ReportIssueForm";

/** Report content in the persistent modal host. */
export function ReportIssueDialog({ context, modalId, onBusyChange }: { context: ModalProps["reportIssue"]; modalId: number; onBusyChange: (state: { id: number; busy: boolean }) => void }) {
  const close = useModalStore((s) => s.close);
  const r = useReportIssue(context.taskId);
  useEffect(() => { onBusyChange({ id: modalId, busy: r.isSending }); }, [modalId, onBusyChange, r.isSending]);
  return (
    <>
      <DialogHeader>
        <DialogTitle>Report something</DialogTitle>
        <DialogDescription>{r.isAdmin ? "Report a problem with this task" : "Your leader sees this immediately"}</DialogDescription>
      </DialogHeader>
      <ReportIssueForm r={r} onClose={() => close(modalId)} />
    </>
  );
}
