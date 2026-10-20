import { Suspense } from "react";
import { BoothListScreen } from "@/features/booths/components/BoothListScreen";

// Suspense: the screen reads ?filter= and ?q=, which needs a boundary with Cache Components
export default function BoothsPage() {
  return (
    <Suspense>
      <BoothListScreen />
    </Suspense>
  );
}
