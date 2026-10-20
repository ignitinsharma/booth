import { Suspense } from "react";
import { IssueListScreen } from "@/features/issues/components/IssueListScreen";

// Suspense: the screen reads ?status= and ?q=, which needs a boundary with Cache Components
export default function IssuesPage() {
  return (
    <Suspense>
      <IssueListScreen />
    </Suspense>
  );
}
