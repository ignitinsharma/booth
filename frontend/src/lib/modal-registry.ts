"use client";

import type { ModalName } from "./modal-store";

export const modalRegistry = {
  createTask: () => import("@/features/tasks/components/TaskFormDialog").then((m) => m.TaskFormDialog),
  newAnnouncement: () => import("@/features/announcements/components/NewAnnouncementDialog").then((m) => m.NewAnnouncementDialog),
};

export function preloadModal(name: ModalName) {
  void modalRegistry[name]();
}
