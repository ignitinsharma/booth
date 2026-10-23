"use client";
import { useRouter } from "next/navigation";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { ChangePasswordForm } from "./ChangePasswordScreen";

/** Change password in a modal over the current page (field app and staff). */
export function PasswordDialog() {
  const router = useRouter();
  return (
    // closing = going back to the page underneath
    <Dialog open onOpenChange={(open) => !open && router.back()}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Change password</DialogTitle>
          <DialogDescription>You stay signed in on this device.</DialogDescription>
        </DialogHeader>
        <ChangePasswordForm className="border-0 bg-transparent p-0" onSuccess={() => router.back()} />
      </DialogContent>
    </Dialog>
  );
}
