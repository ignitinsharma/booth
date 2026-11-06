"use client";

import type { ModalName } from "./modal-store";

export const modalRegistry = {
  createTask: () => import("@/features/tasks/components/TaskFormDialog").then((m) => m.TaskFormDialog),
  createIssue: () => import("@/features/issues/components/IssueFormDialog").then((m) => m.IssueFormDialog),
  newAnnouncement: () => import("@/features/announcements/components/NewAnnouncementDialog").then((m) => m.NewAnnouncementDialog),
  newGroup: () => import("@/features/messages/components/NewGroupDialog").then((m) => m.NewGroupDialog),
  importData: () => import("@/features/admin/components/ImportDialog").then((m) => m.ImportDialog),
  changePassword: () => import("@/features/auth/components/PasswordDialog").then((m) => m.PasswordDialog),
  reportIssue: () => import("@/features/field/components/ReportIssueDialog").then((m) => m.ReportIssueDialog),
  dailyUpdate: () => import("@/features/field/components/DailyUpdateDialog").then((m) => m.DailyUpdateDialog),
  taskDetail: () => import("@/features/tasks/components/TaskDetailDialog").then((m) => m.TaskDetailDialog),
  fieldTaskDetail: () => import("@/features/field/components/TaskDialog").then((m) => m.TaskDialog),
};

export function preloadModal(name: ModalName) {
  void modalRegistry[name]();
}
