"use client";
import { useCallback } from "react";
import { DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { useModalStore } from "@/lib/modal-store";
import { ChangePasswordForm } from "./ChangePasswordScreen";

/** Content for the shared modal host, used from staff and field entry points. */
export function PasswordDialog({ modalId, onBusyChange }: { modalId: number; onBusyChange: (state: { id: number; busy: boolean }) => void }) {
  const close = useModalStore((s) => s.close);
  const setBusy = useCallback((busy: boolean) => onBusyChange({ id: modalId, busy }), [modalId, onBusyChange]);
  return (
    <>
      <DialogHeader>
        <DialogTitle>Change password</DialogTitle>
        <DialogDescription>You stay signed in on this device.</DialogDescription>
      </DialogHeader>
      <ChangePasswordForm className="border-0 bg-transparent p-0" onSuccess={() => close(modalId)} onBusyChange={setBusy} />
    </>
  );
}
