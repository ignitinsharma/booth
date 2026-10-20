"use client";
import { Breadcrumbs } from "@/components/layout/Breadcrumbs";
import { useTaskDetail } from "../hooks/useTaskDetail";
import { TaskDetailContent } from "./TaskDetailContent";

export function TaskDetailScreen() {
  const d = useTaskDetail();
  return <TaskDetailContent d={d} back={<Breadcrumbs />} />;
}
