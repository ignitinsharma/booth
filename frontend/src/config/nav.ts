import {
  Building2, ChartColumn, CircleAlert, House, LayoutDashboard, ListChecks, MapPinned, Megaphone,
  MessageCircle, MessagesSquare, Milestone, ShieldCheck, UserRound, Users, type LucideIcon,
} from "lucide-react";
import type { Permission } from "@/features/auth/types";

export type NavBadge = "tasks" | "issues" | "messages" | "announcements";

export type NavItem = {
  href: string;
  label: string;
  icon: LucideIcon;
  permission?: Permission;
  badge?: NavBadge;
  exact?: boolean;
  also?: string[];
  onSelect?: (el: HTMLElement) => void;
  bottom?: boolean;
};

/** A NavItem resolved for the current user and page. */
export type NavLink = NavItem & { active: boolean; count: number };

export const BADGE_TEXT: Record<NavBadge, string> = { tasks: "overdue", issues: "open", messages: "unread", announcements: "new" };

export const mainNav: NavItem[] = [
  { href: "/dashboard", label: "Dashboard", icon: LayoutDashboard },
  { href: "/booths", label: "Booths", icon: MapPinned, permission: "view_booths" },
  { href: "/people", label: "People", icon: Users, permission: "assign_people" },
  { href: "/tasks", label: "Tasks", icon: ListChecks, permission: "create_task", badge: "tasks" },
  { href: "/issues", label: "Issues", icon: CircleAlert, permission: "resolve_issue", badge: "issues" },
  { href: "/messages", label: "Messages", icon: MessagesSquare, permission: "send_message", badge: "messages" },
  { href: "/announcements", label: "Announcements", icon: Megaphone, permission: "announce", badge: "announcements" },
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
  { href: "/user/messages", label: "Messages", icon: MessageCircle, badge: "messages", bottom: true },
  { href: "/user/announcements", label: "Announcements", icon: Megaphone, badge: "announcements", bottom: true },
  { href: "/user/me", label: "Me", icon: UserRound },
];

/** How many items the phone bottom bar shows before "More". */
export const BOTTOM_NAV_SIZE = 4;
