import { Suspense } from "react";
import { TaskListScreen } from "@/features/tasks/components/TaskListScreen";
import { TaskFormDialog } from "@/features/tasks/components/TaskFormDialog";

// Suspense: the screen reads ?booth=, ?person= and ?issue=, which needs a boundary with Cache Components
export default function NewTaskPage() {
  return (
    <Suspense>
      <TaskListScreen />
      <TaskFormDialog />
    </Suspense>
  );
}
