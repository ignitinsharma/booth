import { Suspense } from "react";
import { BoothDetailScreen } from "@/features/booths/components/BoothDetailScreen";

// Suspense: the screen reads the [id] param and ?tab=, which need a boundary with Cache Components
export default function BoothDetailPage() {
  return (
    <Suspense>
      <BoothDetailScreen />
    </Suspense>
  );
}
