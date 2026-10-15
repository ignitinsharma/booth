import { api } from "@/lib/api";
import type { NewMessageInput, NewMessageOptions, Thread, ThreadSummary } from "./types";

export const messagesApi = {
  threads: () => api.get<ThreadSummary[]>("/messages/threads"),
  thread: (id: number) => api.get<Thread>(`/messages/threads/${id}`),
  reply: (id: number, body: string) => api.post<void>(`/messages/threads/${id}`, { body }),
  newOptions: () => api.get<NewMessageOptions>("/messages/new-options"),
  send: (body: NewMessageInput) => api.post<{ thread_id: number | null; label: string }>("/messages", body),
};
