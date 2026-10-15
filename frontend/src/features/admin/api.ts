import { api } from "@/lib/api";
import type { AccountCreated, AccountInput, Accounts, ImportKind, ImportResult, Org, Permissions } from "./types";

export const adminApi = {
  org: () => api.get<Org>("/admin/org"),
  renameOrg: (name: string) => api.post<void>("/admin/org", { name }),
  addConstituency: (name: string) => api.post<{ id: number }>("/admin/constituencies", { name }),
  users: () => api.get<Accounts>("/admin/users"),
  permissions: () => api.get<Permissions>("/admin/permissions"),
  createUser: (body: AccountInput) => api.post<AccountCreated>("/admin/users", body),
  setConstituencies: (id: number, constituency_ids: number[]) => api.post<void>(`/admin/users/${id}/constituencies`, { constituency_ids }),
  toggleActive: (id: number) => api.post<void>(`/admin/users/${id}/active`),
  resetPassword: (id: number) => api.post<{ password: string }>(`/admin/users/${id}/reset-password`),
  importCsv: (kind: ImportKind, constituencyId: number, file: File, updateExisting: boolean) => {
    const form = new FormData();
    form.set("constituency_id", String(constituencyId));
    form.set("file", file);
    if (kind === "booths") form.set("update_existing", String(updateExisting));
    return api.post<ImportResult>(`/admin/import/${kind}`, form);
  },
};
