"use client";
import { useEffect } from "react";
import { DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { useNewAnnouncement } from "../hooks/useNewAnnouncement";
import { AnnouncementForm } from "./AnnouncementForm";

/** New-announcement form body rendered by the persistent modal host. */
export function NewAnnouncementDialog({ modalId, onBusyChange }: { modalId: number; onBusyChange: (state: { id: number; busy: boolean }) => void }) {
  const a = useNewAnnouncement(modalId);
  useEffect(() => { onBusyChange({ id: modalId, busy: a.isSaving }); }, [onBusyChange, modalId, a.isSaving]);
  return (
    <>
      <DialogHeader>
        <DialogTitle>New announcement</DialogTitle>
        <DialogDescription>Goes to booth phones and can ask people to acknowledge it</DialogDescription>
      </DialogHeader>
      <AnnouncementForm a={a} scrollBooths />
    </>
  );
}
