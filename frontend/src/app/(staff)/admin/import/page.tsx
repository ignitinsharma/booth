import { BoothListScreen } from "@/features/booths/components/BoothListScreen";
import { ImportDialog } from "@/features/admin/components/ImportDialog";
import { Suspense } from "react";

export default function AdminImportPage() {
  return <Suspense><BoothListScreen /><ImportDialog /></Suspense>;
}
