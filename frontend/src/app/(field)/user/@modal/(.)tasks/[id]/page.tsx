import { Suspense } from "react";
import { TaskDialog } from "@/features/field/components/TaskDialog";

// Intercepts client-side links to /user/tasks/<id> and shows the task in a modal over the current page.
// Direct visits and refreshes still render the full app/(field)/user/tasks/[id] page.
export default function TaskDetailModal() {
  return (
    <Suspense>
      <TaskDialog />
    </Suspense>
  );
}
