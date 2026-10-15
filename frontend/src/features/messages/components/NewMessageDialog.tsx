"use client";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { useNewMessage } from "../hooks/useNewMessage";
import { NewMessageForm } from "./NewMessageForm";

/** New-message composer in a modal over the current page (opened by client-side links to /messages/new). */
export function NewMessageDialog() {
  const m = useNewMessage();
  return (
    // closing = going back to the page underneath; ignored while sending
    <Dialog open onOpenChange={(open) => !open && !m.isSending && m.cancel()}>
      <DialogContent className="sm:max-w-2xl">
        <DialogHeader>
          <DialogTitle>New message</DialogTitle>
          <DialogDescription>One person, one booth team, or many booths at once</DialogDescription>
        </DialogHeader>
        <NewMessageForm m={m} />
      </DialogContent>
    </Dialog>
  );
}
