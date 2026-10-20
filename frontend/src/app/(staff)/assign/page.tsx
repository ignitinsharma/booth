import { Suspense } from "react";
import { AssignScreen } from "@/features/people/components/AssignScreen";

// Suspense: the screen reads ?person= and ?booth=, which needs a boundary with Cache Components
export default function AssignPage() {
  return (
    <Suspense>
      <AssignScreen />
    </Suspense>
  );
}
