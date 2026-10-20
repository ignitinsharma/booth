import { Suspense } from "react";
import { TaskFormDialog } from "@/features/tasks/components/TaskFormDialog";

// Intercepts client-side links to /tasks/new and shows the form in a modal over the current page.
// Direct visits and refreshes still render the full app/(staff)/tasks/new page.
export default function NewTaskModal() {
  return (
    <Suspense>
      <TaskFormDialog />
    </Suspense>
  );
}
