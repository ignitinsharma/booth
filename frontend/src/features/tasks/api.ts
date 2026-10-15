import { api } from "@/lib/api";
import type { Task, TaskDetail, TaskInput, TaskOptions } from "./types";

export const tasksApi = {
  list: () => api.get<Task[]>("/tasks"),
  newOptions: (query: string) => api.get<TaskOptions>(`/tasks/new-options${query}`),
  create: (body: TaskInput) => api.post<{ id: number }>("/tasks", body),
  get: (id: number) => api.get<TaskDetail>(`/tasks/${id}`),
  setStatus: (id: number, status: TaskDetail["state"]) => api.post<void>(`/tasks/${id}/status`, { status }),
  extend: (id: number, hours: number) => api.post<void>(`/tasks/${id}/extend`, { hours }),
  reassign: (id: number, assigneeId: number) => api.post<void>(`/tasks/${id}/reassign`, { assignee_id: assigneeId }),
  addNote: (id: number, note: string) => api.post<void>(`/tasks/${id}/note`, { note }),
};
