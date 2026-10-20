import { Suspense } from "react";
import { TaskFormScreen } from "@/features/tasks/components/TaskFormScreen";

// Suspense: the screen reads ?booth=, ?person= and ?issue=, which needs a boundary with Cache Components
export default function NewTaskPage() {
  return (
    <Suspense>
      <TaskFormScreen />
    </Suspense>
  );
}
