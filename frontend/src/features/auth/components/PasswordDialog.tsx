"use client";
import { useCloseRouteModal } from "@/components/shared/RouteModalNavigation";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { ChangePasswordForm } from "./ChangePasswordScreen";

/** Change password in a modal over the current page (field app and staff). */
export function PasswordDialog({ parentHref }: { parentHref: "/account" | "/user/me" }) {
  const close = useCloseRouteModal(parentHref);
  return (
    // closing = going back to the page underneath
    <Dialog open onOpenChange={(open) => !open && close()}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Change password</DialogTitle>
          <DialogDescription>You stay signed in on this device.</DialogDescription>
        </DialogHeader>
        <ChangePasswordForm className="border-0 bg-transparent p-0" />
      </DialogContent>
    </Dialog>
  );
}
