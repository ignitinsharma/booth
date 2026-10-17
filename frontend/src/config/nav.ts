import {
  Building2, ChartColumn, CircleAlert, FileUp, LayoutDashboard, ListChecks, MapPinned, Megaphone, MessagesSquare,
  Milestone, ShieldCheck, UserCog, Users, type LucideIcon,
} from "lucide-react";
import type { Permission } from "@/features/auth";

export type NavBadge = "tasks" | "issues" | "messages";

export type NavItem = {
  href: string;
  label: string;
  icon: LucideIcon;
  /** Hidden unless the user has this permission (from /api/v1/me). */
  permission?: Permission;
  /** Which /api/v1/nav-counts number to show on this item. */
  badge?: NavBadge;
  /** Active only on this exact path, not its children. */
  exact?: boolean;
};

/** A NavItem resolved for the current user and page. */
export type NavLink = NavItem & { active: boolean; count: number };

export const BADGE_TEXT: Record<NavBadge, string> = { tasks: "overdue", issues: "open", messages: "unread" };

export const mainNav: NavItem[] = [
  { href: "/dashboard", label: "Dashboard", icon: LayoutDashboard },
  { href: "/booths", label: "Booths", icon: MapPinned, permission: "view_booths" },
  { href: "/people", label: "People", icon: Users, permission: "assign_people" },
  { href: "/tasks", label: "Tasks", icon: ListChecks, permission: "create_task", badge: "tasks" },
  { href: "/issues", label: "Issues", icon: CircleAlert, permission: "resolve_issue", badge: "issues" },
  { href: "/messages", label: "Messages", icon: MessagesSquare, permission: "send_message", badge: "messages" },
  { href: "/announcements", label: "Announcements", icon: Megaphone, permission: "announce" },
  { href: "/reports", label: "Reports", icon: ChartColumn, permission: "view_reports" },
];

export const adminNav: NavItem[] = [
  { href: "/admin", label: "Organisation", icon: Building2, permission: "manage_users", exact: true },
  { href: "/admin/users", label: "People & roles", icon: UserCog, permission: "manage_users" },
  { href: "/admin/import", label: "Import", icon: FileUp, permission: "import_data" },
  { href: "/admin/permissions", label: "Permissions", icon: ShieldCheck, permission: "manage_users" },
  { href: "/admin/roadmap", label: "Build phases", icon: Milestone, permission: "manage_users" },
];

/** How many items the phone bottom bar shows before "More". */
export const BOTTOM_NAV_SIZE = 4;
