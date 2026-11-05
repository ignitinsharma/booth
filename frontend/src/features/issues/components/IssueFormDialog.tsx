"use client";
import { useEffect } from "react";
import { DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { useIssueForm } from "../hooks/useIssueForm";
import type { IssueContext } from "../issue-options";
import { IssueForm } from "./IssueForm";

type Props = { context: IssueContext; modalId: number; onBusyChange: (state: { id: number; busy: boolean }) => void };

export function IssueFormDialog({ context, modalId, onBusyChange }: Props) {
  const form = useIssueForm(context, modalId);
  useEffect(() => { onBusyChange({ id: modalId, busy: form.isSaving }); }, [onBusyChange, modalId, form.isSaving]);
  return (
    <>
      <DialogHeader>
        <DialogTitle>Report an issue</DialogTitle>
        <DialogDescription>Report something that needs attention at a booth.</DialogDescription>
      </DialogHeader>
      <IssueForm form={form} />
    </>
  );
}
