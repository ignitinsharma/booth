import type { Role } from "@/features/auth/types";

/** GET /api/v1/admin/users */
export type Account = {
  id: number;
  name: string;
  phone: string | null;
  email: string | null;
  role: Role;
  is_active: boolean;
  booths: number[];
  constituency_ids: number[];
  last_seen: string;
};
export type Accounts = {
  users: Account[];
  counts: Record<Role, number>;
  status_counts: { active: number; deactivated: number };
  role_counts_by_status: Record<"active" | "deactivated", Record<Role, number>>;
  constituencies: { id: number; name: string }[];
  is_tenant: boolean;
};
export type AccountInput = { name: string; phone: string; role: Role; constituency_ids: number[] };
export type AccountCreated = { id: number; name: string; phone: string | null; password: string };

export type ImportKind = "booths" | "people";

/** POST /api/v1/admin/import/{booths|people}. Any problem means nothing was imported. */
export type ImportResult = {
  file: string;
  read: number;
  created: number;
  updated: number;
  errors: { line: number; message: string }[];
  credentials: { name: string; phone: string; password: string }[];
};
