"use client";
import { PageHeader } from "@/components/layout/PageHeader";
import { Card } from "@/components/ui/card";
import { useTaskForm } from "../hooks/useTaskForm";
import { TaskForm } from "./TaskForm";

/** Full-page version of the create-task form (direct visits and refreshes of /tasks/new). */
export function TaskFormScreen() {
  const t = useTaskForm();
  return (
    <div className="flex flex-col gap-6">
      <PageHeader eyebrow={t.subtitle} title="Create task" />
      <Card className="max-w-2xl px-6">
        <TaskForm t={t} />
      </Card>
    </div>
  );
}
