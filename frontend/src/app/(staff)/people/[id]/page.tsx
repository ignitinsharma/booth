import { Suspense } from "react";
import { PersonDetailScreen } from "@/features/people/components/PersonDetailScreen";

// Suspense: the screen reads the [id] param, which needs a boundary with Cache Components
export default function PersonDetailPage() {
  return (
    <Suspense>
      <PersonDetailScreen />
    </Suspense>
  );
}
