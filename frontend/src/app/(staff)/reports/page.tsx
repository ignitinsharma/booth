import { Suspense } from "react";
import { ReportsScreen } from "@/features/reports/components/ReportsScreen";

// Suspense: the screen reads ?range=, which needs a boundary with Cache Components
export default function ReportsPage() {
  return (
    <Suspense>
      <ReportsScreen />
    </Suspense>
  );
}
