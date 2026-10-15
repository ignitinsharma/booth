import { api } from "@/lib/api";
import type { Org } from "./types";

export const adminApi = {
  org: () => api.get<Org>("/admin/org"),
  renameOrg: (name: string) => api.post<void>("/admin/org", { name }),
  addConstituency: (name: string) => api.post<{ id: number }>("/admin/constituencies", { name }),
};
