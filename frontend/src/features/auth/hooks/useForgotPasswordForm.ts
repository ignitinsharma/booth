"use client";
import { useMutation } from "@tanstack/react-query";
import { useSearchParams } from "next/navigation";
import { useState } from "react";
import { ApiError } from "@/lib/api";
import { authApi } from "../api";

type Field = "phone" | "password" | "confirm";
const EMPTY = { phone: "", password: "", confirm: "" };
const FOCUS_ORDER: Field[] = ["phone", "password", "confirm"];

export function useForgotPasswordForm() {
  const returnTo = useSearchParams().get("from") === "admin" ? "/admin/login" : "/login";
  const [values, setValues] = useState(EMPTY);
  const [errors, setErrors] = useState<Partial<Record<Field, string>>>({});
  const reset = useMutation({
    mutationFn: () => authApi.resetPassword({
      phone: values.phone.trim(), new: values.password, confirm: values.confirm,
    }),
  });

  const clear = () => {
    setValues(EMPTY);
    setErrors({});
    reset.reset();
  };

  const setField = (field: Field, value: string) => {
    setValues((current) => ({ ...current, [field]: value }));
    setErrors((current) => ({ ...current, [field]: undefined }));
    if (reset.isError) reset.reset();
  };

  const submit = (event: React.FormEvent) => {
    event.preventDefault();
    const next: Partial<Record<Field, string>> = {};
    if (values.phone.replace(/\D/g, "").length < 10) next.phone = "Enter a 10-digit phone number.";
    if (values.password.length < 8) next.password = "New password must be at least 8 characters.";
    if (values.password !== values.confirm) next.confirm = "The two new passwords do not match.";
    setErrors(next);
    const first = FOCUS_ORDER.find((field) => next[field]);
    if (first) document.getElementById(first)?.focus();
    else reset.mutate();
  };

  const formError = reset.error instanceof ApiError
    ? reset.error.status === 429 ? reset.error.message : reset.error.status === 400
      ? reset.error.message : "Something went wrong. Please try again."
    : reset.error ? "Something went wrong. Please try again." : "";

  return { values, errors, setField, submit, clear, returnTo, formError,
    isSubmitting: reset.isPending, success: reset.data?.message };
}
