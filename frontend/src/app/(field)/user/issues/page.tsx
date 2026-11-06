import { Suspense } from "react";
import { IssueListScreen } from "@/features/issues/components/IssueListScreen";

export default function FieldIssuesPage() {
  return <Suspense><IssueListScreen mode="field" /></Suspense>;
}
