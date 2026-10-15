import { Suspense } from "react";
import { IssueDetailScreen } from "@/features/issues";

// Suspense: the screen reads the [id] param, which needs a boundary with Cache Components
export default function IssueDetailPage() {
  return (
    <Suspense>
      <IssueDetailScreen />
    </Suspense>
  );
}
