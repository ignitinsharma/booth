import { api } from "@/lib/api";
import type { Announcement, AnnouncementInput, BoothChoice } from "./types";

export const announcementsApi = {
  list: (limit?: number, before?: number) => {
    const params = new URLSearchParams();
    if (limit) params.set("limit", String(limit));
    if (before) params.set("before", String(before));
    return api.get<Announcement[]>(`/announcements${params.size ? `?${params}` : ""}`);
  },
  publish: (body: AnnouncementInput) => api.post<{ id: number }>("/announcements", body),
  remind: (id: number) => api.post<{ reminded: number }>(`/announcements/${id}/remind`),
  booths: () => api.get<BoothChoice[]>("/booths"),
};
