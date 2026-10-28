/** Keys of PERMISSIONS in app/security.py. */
export type Permission =
  | "view_booths" | "create_task" | "complete_task" | "assign_people" | "report_issue" | "resolve_issue"
  | "send_message" | "announce" | "view_reports" | "export_data" | "view_audit" | "manage_users" | "import_data";

export type Role = "admin" | "leader" | "field";

export type OrganisationSummary = { id: number; name: string; is_tenant: boolean };

/** GET /api/v1/me (MeOut in app/routers/api.py) */
export type Me = {
  id: number;
  name: string;
  phone: string | null;
  email: string | null;
  role: Role;
  organisation: OrganisationSummary | null;
  booths: number[];
  permissions: Permission[];
  campaign: string;
  summary_enabled: boolean;
};

export const ROLE_LABEL: Record<Role, string> = { admin: "Admin", leader: "Leader", field: "Field worker" };
