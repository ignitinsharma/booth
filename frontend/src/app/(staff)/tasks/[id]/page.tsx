import { Suspense } from "react";
import { TaskDetailScreen } from "@/features/tasks/components/TaskDetailScreen";

// Suspense: the screen reads the [id] param, which needs a boundary with Cache Components
export default function TaskDetailPage() {
  return (
    <Suspense>
      <TaskDetailScreen />
    </Suspense>
  );
}
