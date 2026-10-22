import { Suspense } from "react";
import { FieldHomeScreen } from "@/features/field/components/FieldHomeScreen";
import { ReportIssueDialog } from "@/features/field/components/ReportIssueDialog";

// Suspense: the screen reads ?task=, which needs a boundary with Cache Components
export default function FieldReportPage() {
  return (
    <Suspense>
      <FieldHomeScreen />
      <ReportIssueDialog />
    </Suspense>
  );
}
