"use client";

import { create } from "zustand";

export type AssignOpenOptions = { initialPersonId?: number; initialBoothIds?: number[] };

type AssignStore = AssignOpenOptions & {
  isOpen: boolean;
  open: (opts?: AssignOpenOptions) => void;
  close: () => void;
};

export const useAssignStore = create<AssignStore>((set) => ({
  isOpen: false,
  open: (opts) => set({ isOpen: true, initialPersonId: opts?.initialPersonId, initialBoothIds: opts?.initialBoothIds }),
  close: () => set({ isOpen: false, initialPersonId: undefined, initialBoothIds: undefined }),
}));
