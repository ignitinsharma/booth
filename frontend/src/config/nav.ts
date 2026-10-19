import {
  Building2, ChartColumn, CircleAlert, ClipboardCheck, House, LayoutDashboard, ListChecks, MapPinned, Megaphone,
  MessageCircle, MessagesSquare, Milestone, ShieldCheck, UserRound, Users, type LucideIcon,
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
  /** Also counts as active on these extra paths (e.g. Me stays lit on /password). */
  also?: string[];
  /** Shows in the phone bottom bar; the rest go behind "More". */
  bottom?: boolean;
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
  { href: "/admin/permissions", label: "Permissions", icon: ShieldCheck, permission: "manage_users" },
  { href: "/admin/roadmap", label: "Build phases", icon: Milestone, permission: "manage_users" },
];

/** The field app's own nav (DESIGN.md §7): same sidebar on desktop, four tabs + "More" on phones. */
export const fieldNav: NavItem[] = [
  { href: "/user", label: "Home", icon: House, exact: true, bottom: true },
  { href: "/user/booths", label: "My booths", icon: MapPinned },
  { href: "/user/tasks", label: "Tasks", icon: ListChecks, bottom: true },
  { href: "/user/daily", label: "Daily update", icon: ClipboardCheck },
  { href: "/user/report", label: "Report issue", icon: CircleAlert },
  { href: "/user/messages", label: "Messages", icon: MessageCircle, badge: "messages", bottom: true },
  { href: "/user/me", label: "Me", icon: UserRound, bottom: true, also: ["/user/password"] },
];

/** How many items the phone bottom bar shows before "More". */
export const BOTTOM_NAV_SIZE = 4;
