import { Suspense } from "react";
import { NewMessageDialog } from "@/features/messages";

// Intercepts client-side links to /messages/new and shows the composer in a modal over the current page.
// Direct visits and refreshes still render the full app/(staff)/messages/new page.
export default function NewMessageModal() {
  return (
    <Suspense>
      <NewMessageDialog />
    </Suspense>
  );
}
