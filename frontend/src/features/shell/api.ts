import { api } from "@/lib/api";
import type { NavBadge } from "@/config/nav";

export const shellApi = {
  /** Sidebar badges: overdue tasks, open issues, unread messages, new announcements. */
  navCounts: () => api.get<Record<NavBadge, number>>("/nav-counts"),
};
