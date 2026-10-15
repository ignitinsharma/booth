"use client";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { useNewAnnouncement } from "../hooks/useNewAnnouncement";
import { AnnouncementForm } from "./AnnouncementForm";

/** New-announcement form in a modal over the current page (opened by client-side links to /announcements/new). */
export function NewAnnouncementDialog() {
  const a = useNewAnnouncement();
  return (
    // closing = going back to the page underneath; ignored while publishing
    <Dialog open onOpenChange={(open) => !open && !a.isSaving && a.cancel()}>
      <DialogContent className="sm:max-w-2xl">
        <DialogHeader>
          <DialogTitle>New announcement</DialogTitle>
          <DialogDescription>Goes to booth phones and can ask people to acknowledge it</DialogDescription>
        </DialogHeader>
        <AnnouncementForm a={a} />
      </DialogContent>
    </Dialog>
  );
}
