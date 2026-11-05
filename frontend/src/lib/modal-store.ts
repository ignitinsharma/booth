"use client";

import { create } from "zustand";

export type ModalProps = {
  createTask: { boothId?: number; personId?: number; issueId?: number };
  createIssue: { boothId?: number };
  newAnnouncement: Record<string, never>;
  newGroup: Record<string, never>;
  importData: Record<string, never>;
  changePassword: Record<string, never>;
  reportIssue: { taskId?: number };
  dailyUpdate: Record<string, never>;
  taskDetail: { id: number; deepLink?: string };
  fieldTaskDetail: { id: number; deepLink?: string };
};
export type ModalName = keyof ModalProps;
export type ActiveModal = { [K in ModalName]: { name: K; props: ModalProps[K]; id: number; trigger: HTMLElement | null } }[ModalName];

type ModalStore = {
  modal: ActiveModal | null;
  open: <K extends ModalName>(name: K, props?: ModalProps[K], trigger?: HTMLElement | null) => void;
  replace: <K extends ModalName>(name: K, props?: ModalProps[K]) => void;
  close: (id?: number) => void;
};

let nextId = 0;
export const useModalStore = create<ModalStore>((set, get) => ({
  modal: null,
  open: (name, props, trigger) => set({ modal: { name, props: props ?? {}, id: ++nextId, trigger: trigger ?? document.activeElement as HTMLElement | null } as ActiveModal }),
  replace: (name, props) => set({ modal: { name, props: props ?? {}, id: ++nextId, trigger: get().modal?.trigger ?? null } as ActiveModal }),
  close: (id) => {
    const current = get().modal;
    if (!current || (id !== undefined && current.id !== id)) return;
    set({ modal: null });
    // Base UI restores focus on its own for native triggers; store triggers can be removed (menu items).
    requestAnimationFrame(() => {
      const target = current.trigger?.isConnected ? current.trigger : document.querySelector<HTMLElement>('[data-slot="dropdown-menu-trigger"]');
      target?.focus();
    });
  },
}));
