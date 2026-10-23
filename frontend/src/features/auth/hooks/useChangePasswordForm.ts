"use client";
import { useMutation } from "@tanstack/react-query";
import { useState } from "react";
import { authApi } from "../api";
import { toastManager } from "@/components/ui/ToastProvider";

const EMPTY = { current: "", new: "", confirm: "" };
export type PasswordField = keyof typeof EMPTY;

export function useChangePasswordForm(onSuccess?: () => void) {
  const [values, setValues] = useState(EMPTY);

  const save = useMutation({
    mutationFn: () => authApi.changePassword(values),
    onSuccess: () => {
      setValues(EMPTY);
      toastManager.add({
        title: "Password changed successfully",
        description: "Your password has been updated.",
        type: "success",
      });
      onSuccess?.();
    },
  });

  return {
    values,
    setField: (field: PasswordField, value: string) => {
      setValues((v) => ({ ...v, [field]: value }));
      if (!save.isIdle) save.reset(); // clear the old message once the user edits again
    },
    submit: (event: React.FormEvent) => {
      event.preventDefault();
      save.mutate();
    },
    canSubmit: !save.isPending && Object.values(values).every(Boolean),
    isSaving: save.isPending,
    error: save.error?.message ?? "",
    saved: save.isSuccess,
  };
}
