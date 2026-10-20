import { Suspense } from "react";
import { FieldTaskScreen } from "@/features/field/components/FieldTaskScreen";

// Suspense: the screen reads the [id] param, which needs a boundary with Cache Components
export default function FieldTaskPage() {
  return (
    <Suspense>
      <FieldTaskScreen />
    </Suspense>
  );
}
