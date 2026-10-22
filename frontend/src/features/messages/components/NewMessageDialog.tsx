"use client";
import { useEffect } from "react";
import { DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import type { ModalProps } from "@/lib/modal-store";
import { useNewMessage } from "../hooks/useNewMessage";
import { NewMessageForm } from "./NewMessageForm";

/** New-message composer body rendered by the persistent modal host. */
export function NewMessageDialog({ context, modalId, onBusyChange }: { context: ModalProps["newMessage"]; modalId: number; onBusyChange: (state: { id: number; busy: boolean }) => void }) {
  const m = useNewMessage(context, modalId);
  useEffect(() => { onBusyChange({ id: modalId, busy: m.isSending }); }, [onBusyChange, modalId, m.isSending]);
  return (
    <>
        <DialogHeader>
          <DialogTitle>New message</DialogTitle>
          <DialogDescription>One person, one booth team, or many booths at once</DialogDescription>
        </DialogHeader>
        <NewMessageForm m={m} />
    </>
  );
}
