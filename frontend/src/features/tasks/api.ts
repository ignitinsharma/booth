import { api } from "@/lib/api";
import type { Task } from "./types";

export const tasksApi = {
  list: () => api.get<Task[]>("/tasks"),
};
