import { api } from "@/lib/api";
import type { Announcement, AnnouncementInput, BoothChoice } from "./types";

export const announcementsApi = {
  list: (status: "new" | "read", before?: number) =>
    api.get<Announcement[]>(`/announcements?status=${status}${before ? `&before=${before}` : ""}`),
  read: (id: number) => api.post<void>(`/announcements/${id}/read`),
  publish: (body: AnnouncementInput) => api.post<{ id: number }>("/announcements", body),
  remind: (id: number) => api.post<{ reminded: number }>(`/announcements/${id}/remind`),
  booths: () => api.get<BoothChoice[]>("/booths"),
};
