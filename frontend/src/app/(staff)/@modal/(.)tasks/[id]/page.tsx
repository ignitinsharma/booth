import { Suspense } from "react";
import { TaskDetailDialog } from "@/features/tasks/components/TaskDetailDialog";

// Intercepts client-side links to /tasks/<id> and shows the task in a modal over the current page.
// Direct visits and refreshes still render the full app/(staff)/tasks/[id] page.
export default function TaskDetailModal() {
  return (
    <Suspense>
      <TaskDetailDialog />
    </Suspense>
  );
}
