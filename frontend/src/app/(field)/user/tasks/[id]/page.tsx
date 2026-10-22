import { Suspense } from "react";
import { FieldTasksScreen } from "@/features/field/components/FieldTasksScreen";
import { TaskDialog } from "@/features/field/components/TaskDialog";

// Suspense: the screen reads the [id] param, which needs a boundary with Cache Components
export default function FieldTaskPage() {
  return (
    <Suspense>
      <FieldTasksScreen />
      <TaskDialog />
    </Suspense>
  );
}
