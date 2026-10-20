import { ImportDialog } from "@/features/admin/components/ImportDialog";

// Intercepts client-side links to /admin/import (the Booths page "Import CSV" button) and shows
// the import cards in a modal over the current page. Direct visits render the full page.
export default function ImportModal() {
  return <ImportDialog />;
}
