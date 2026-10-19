"use client";
import { useRouter } from "next/navigation";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { ImportBody } from "./ImportBody";

/** Import CSV in a modal over the current page (opened by client-side links to /admin/import). */
export function ImportDialog() {
  const router = useRouter();
  // closing = going back to the page underneath
  return (
    <Dialog open onOpenChange={(open) => !open && router.back()}>
      <DialogContent className="sm:max-w-2xl lg:max-w-4xl">
        <DialogHeader>
          <DialogTitle>Import booths &amp; people</DialogTitle>
          <DialogDescription>Hundreds of booths should never be typed by hand.</DialogDescription>
        </DialogHeader>
        <ImportBody />
      </DialogContent>
    </Dialog>
  );
}
