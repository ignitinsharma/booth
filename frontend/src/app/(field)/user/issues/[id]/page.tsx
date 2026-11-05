import { Suspense } from "react";
import { IssueDetailScreen } from "@/features/issues/components/IssueDetailScreen";

export default function FieldIssueDetailPage() {
  return <Suspense><IssueDetailScreen mode="field" /></Suspense>;
}
