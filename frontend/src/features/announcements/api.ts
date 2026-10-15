import { api } from "@/lib/api";
import type { Announcement, AnnouncementInput, BoothChoice } from "./types";

export const announcementsApi = {
  list: () => api.get<Announcement[]>("/announcements"),
  publish: (body: AnnouncementInput) => api.post<{ id: number }>("/announcements", body),
  remind: (id: number) => api.post<{ reminded: number }>(`/announcements/${id}/remind`),
  booths: () => api.get<BoothChoice[]>("/booths"),
};
