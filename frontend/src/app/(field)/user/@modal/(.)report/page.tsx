import { Suspense } from "react";
import { ReportIssueDialog } from "@/features/field/components/ReportIssueDialog";

// Intercepts client-side links to /user/report and shows the form in a modal over the current page.
// Direct visits and refreshes still render the full app/(field)/user/report page.
export default function ReportIssueModal() {
  return (
    <Suspense>
      <ReportIssueDialog />
    </Suspense>
  );
}
