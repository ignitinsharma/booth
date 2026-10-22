import { Suspense } from "react";
import { TaskListScreen } from "@/features/tasks/components/TaskListScreen";
import { TaskDetailDialog } from "@/features/tasks/components/TaskDetailDialog";

// Suspense: the screen reads the [id] param, which needs a boundary with Cache Components
export default function TaskDetailPage() {
  return (
    <Suspense>
      <TaskListScreen />
      <TaskDetailDialog />
    </Suspense>
  );
}
