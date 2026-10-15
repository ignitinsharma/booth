import { api } from "@/lib/api";
import type { FieldHome } from "./types";

export const fieldApi = {
  /** Passing a booth makes it the current booth (kept in the session, shared with the old /m app). */
  home: (booth?: number) => api.get<FieldHome>(`/m/home${booth ? `?booth=${booth}` : ""}`),
  ack: (id: number) => api.post<void>(`/m/announcements/${id}/ack`),
  badges: () => api.get<{ unread: number }>("/m/badges"),
};
