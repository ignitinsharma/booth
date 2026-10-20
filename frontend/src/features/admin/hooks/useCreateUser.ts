"use client";
import { useMutation } from "@tanstack/react-query";
import { useState } from "react";
import { ROLE_LABEL } from "@/features/auth/types";
import type { Role } from "@/features/auth/types";
import { adminApi } from "../api";
import type { AccountCreated } from "../types";

// field first: most new accounts are booth workers
export const NEW_ROLES: { value: Role; label: string }[] = (["field", "leader", "admin"] as Role[]).map((r) => ({ value: r, label: ROLE_LABEL[r] }));

type Fields = { name: string; phone: string; role: Role; constituency_ids: number[] };

export function useCreateUser(onCreated: (created: AccountCreated) => void) {
  const [f, setF] = useState<Fields>({ name: "", phone: "", role: "field", constituency_ids: [] });
  const save = useMutation({
    mutationFn: () => adminApi.createUser({ ...f, constituency_ids: f.role === "leader" ? f.constituency_ids : [] }),
    onSuccess: onCreated,
  });

  const set = (fn: (cur: Fields) => Partial<Fields>) => {
    if (save.isError) save.reset();
    setF((cur) => ({ ...cur, ...fn(cur) }));
  };
  const digits = f.phone.replace(/\D/g, "");

  return {
    fields: f,
    setName: (name: string) => set(() => ({ name })),
    setPhone: (phone: string) => set(() => ({ phone })),
    setRole: (role: Role) => set(() => ({ role })),
    toggleConstituency: (id: number) =>
      set((cur) => ({ constituency_ids: cur.constituency_ids.includes(id) ? cur.constituency_ids.filter((x) => x !== id) : [...cur.constituency_ids, id] })),
    isLeader: f.role === "leader",
    canSave: !save.isPending && f.name.trim() !== "" && digits.length >= 10,
    isSaving: save.isPending,
    saveError: save.error?.message ?? "",
    submit: (event: React.FormEvent) => {
      event.preventDefault();
      save.mutate();
    },
  };
}
