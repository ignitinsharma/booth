import { Suspense } from "react";
import { FieldThreadScreen } from "@/features/field/components/FieldThreadScreen";

// Suspense: the screen reads the [id] param, which needs a boundary with Cache Components
export default function FieldThreadPage() {
  return (
    <Suspense>
      <FieldThreadScreen />
    </Suspense>
  );
}
