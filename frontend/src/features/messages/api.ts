import { api } from "@/lib/api";
import type { MessageDirectory, Thread, ThreadSummary } from "./types";

export const messagesApi = {
  threads: () => api.get<ThreadSummary[]>("/messages/threads"),
  thread: (id: number) => api.get<Thread>(`/messages/threads/${id}`),
  reply: (id: number, body: string) => api.post<void>(`/messages/threads/${id}`, { body }),
  directory: () => api.get<MessageDirectory>("/messages/directory"),
  openDirect: (personId: number) => api.post<{ thread_id: number }>("/messages/direct", { person_id: personId }),
  openBooth: (boothId: number) => api.post<{ thread_id: number }>(`/messages/booths/${boothId}/open`),
  createGroup: (name: string, memberIds: number[]) => api.post<{ thread_id: number }>("/messages/groups", { name, member_ids: memberIds }),
  renameGroup: (id: number, name: string) => api.patch<{ thread_id: number }>(`/messages/groups/${id}`, { name }),
  addGroupMembers: (id: number, userIds: number[]) => api.post<{ thread_id: number }>(`/messages/groups/${id}/members`, { user_ids: userIds }),
  removeGroupMember: (id: number, userId: number) => api.delete<{ thread_id: number }>(`/messages/groups/${id}/members/${userId}`),
};
