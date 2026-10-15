import { api } from "@/lib/api";
import type { Thread, ThreadSummary } from "./types";

export const messagesApi = {
  threads: () => api.get<ThreadSummary[]>("/messages/threads"),
  thread: (id: number) => api.get<Thread>(`/messages/threads/${id}`),
  reply: (id: number, body: string) => api.post<void>(`/messages/threads/${id}`, { body }),
};
