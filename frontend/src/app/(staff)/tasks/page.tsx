import { Suspense } from "react";
import { TaskListScreen } from "@/features/tasks/components/TaskListScreen";

// Suspense: the screen reads ?status= and ?q=, which needs a boundary with Cache Components
export default function TasksPage() {
  return (
    <Suspense>
      <TaskListScreen />
    </Suspense>
  );
}
