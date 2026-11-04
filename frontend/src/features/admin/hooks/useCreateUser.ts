"use client";
import { useMutation } from "@tanstack/react-query";
import { useEffect, useState } from "react";
import { ROLE_LABEL } from "@/features/auth/types";
import type { Role } from "@/features/auth/types";
import { useDebouncedValue } from "@/hooks/useDebouncedValue";
import { ApiError } from "@/lib/api";
import { adminApi } from "../api";
import type { AccountCreated } from "../types";

// field first: most new accounts are booth workers
export const NEW_ROLES: { value: Role; label: string }[] = (["field", "leader", "admin"] as Role[]).map((r) => ({ value: r, label: ROLE_LABEL[r] }));

type Fields = { name: string; phone: string; role: Role; constituency_ids: number[] };

export function useCreateUser(onCreated: (created: AccountCreated) => void) {
  const [f, setF] = useState<Fields>({ name: "", phone: "", role: "field", constituency_ids: [] });
  const settledName = useDebouncedValue(f.name, 400);
  const [check, setCheck] = useState<{ name: string; exists: boolean | null; error: string }>({ name: "", exists: null, error: "" });
  useEffect(() => {
    if (!settledName.trim() || settledName !== f.name) return;
    const controller = new AbortController();
    adminApi.nameExists(settledName, controller.signal)
      .then(({ exists }) => {
        if (!controller.signal.aborted) setCheck({ name: settledName, exists, error: "" });
      })
      .catch(() => {
        if (!controller.signal.aborted) setCheck({ name: settledName, exists: null, error: "Could not check this name. Try again." });
      });
    return () => controller.abort();
  }, [f.name, settledName]);
  const save = useMutation({
    mutationFn: () => adminApi.createUser({ ...f, constituency_ids: f.role === "leader" ? f.constituency_ids : [] }),
    onSuccess: onCreated,
  });

  const set = (fn: (cur: Fields) => Partial<Fields>) => {
    if (save.isError) save.reset();
    setF((cur) => ({ ...cur, ...fn(cur) }));
  };
  const digits = f.phone.replace(/\D/g, "");
  const currentCheck = check.name === f.name ? check : null;
  const serverNameError = save.error instanceof ApiError && save.error.code === "duplicate_name"
    ? save.error.message : "";
  const nameError = serverNameError || (currentCheck?.exists ? "This name is already used. Add a surname or a different name." : "");
  const isCheckingName = !!f.name.trim() && (settledName !== f.name || !currentCheck || (currentCheck.exists === null && !currentCheck.error));
  const canSave = !save.isPending && !serverNameError && currentCheck?.exists === false && digits.length >= 10;

  return {
    fields: f,
    setName: (name: string) => {
      set(() => ({ name }));
      setCheck({ name, exists: null, error: "" });
    },
    setPhone: (phone: string) => set(() => ({ phone })),
    setRole: (role: Role) => set(() => ({ role })),
    toggleConstituency: (id: number) =>
      set((cur) => ({ constituency_ids: cur.constituency_ids.includes(id) ? cur.constituency_ids.filter((x) => x !== id) : [...cur.constituency_ids, id] })),
    isLeader: f.role === "leader",
    canSave,
    isSaving: save.isPending,
    isCheckingName,
    nameError,
    nameCheckError: currentCheck?.error ?? "",
    saveError: serverNameError ? "" : save.error?.message ?? "",
    submit: (event: React.FormEvent) => {
      event.preventDefault();
      if (canSave) save.mutate();
    },
  };
}
