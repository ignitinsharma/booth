import { Suspense } from "react";
import { FieldReportScreen } from "@/features/field/components/FieldReportScreen";

// Suspense: the screen reads ?task=, which needs a boundary with Cache Components
export default function FieldReportPage() {
  return (
    <Suspense>
      <FieldReportScreen />
    </Suspense>
  );
}
