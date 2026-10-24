import type { Role } from "@/features/auth/types";

/** GET /api/v1/admin/org (app/routers/api.py) */
export type Org = {
  name: string;
  is_tenant: boolean;
  constituencies: { id: number; name: string; booths: number }[];
  totals: {
    constituencies: number;
    booths: number;
    covered_booths: number;
    uncovered_booths: number;
    coverage_percent: number | null;
    people: number;
    assignments: number;
    active_field_people: number;
    inactive_field_people: number;
    unassigned_field_people: number;
    supervisors: number;
  };
};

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

/** GET /api/v1/admin/permissions: the PERMISSIONS table in app/security.py */
export type Permissions = {
  roles: { key: Role; label: string }[];
  rows: { key: string; label: string; grants: Record<Role, boolean | string> }[];
};
