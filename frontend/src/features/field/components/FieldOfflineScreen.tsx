"use client";
import { WifiOff } from "lucide-react";
import { EmptyState } from "@/components/shared/EmptyState";
import { Button } from "@/components/ui/button";
import { ButtonLink } from "@/components/ui/button-link";

/** Shown by the service worker for a field page this phone has never opened, while there is no signal. */
export function FieldOfflineScreen() {
  return (
    <EmptyState
      icon={WifiOff}
      title="You are offline"
      description="This page hasn't been opened on this phone yet. Pages you've visited still work, and forms you fill in are saved and sent when signal returns."
      action={
        <div className="flex flex-col gap-2 sm:flex-row">
          <Button onClick={() => location.reload()}>Try again</Button>
          <ButtonLink variant="outline" href="/user">Go to Home</ButtonLink>
        </div>
      }
    />
  );
}
