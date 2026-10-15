import { api } from "@/lib/api";
import type { Task, TaskInput, TaskOptions } from "./types";

export const tasksApi = {
  list: () => api.get<Task[]>("/tasks"),
  newOptions: (query: string) => api.get<TaskOptions>(`/tasks/new-options${query}`),
  create: (body: TaskInput) => api.post<{ id: number }>("/tasks", body),
};
