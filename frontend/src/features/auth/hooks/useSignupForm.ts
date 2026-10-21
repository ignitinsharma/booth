"use client";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { ApiError } from "@/lib/api";
import { clearOfflineData } from "@/lib/offline-cache";
import { authApi, meKey } from "../api";

const EMPTY = { name: "", email: "", password: "", confirm: "", constituency: "" };
const EMAIL_RE = /^[^@\s]+@[^@\s]+\.[^@\s]+$/;
export type SignupField = keyof typeof EMPTY;

function validate(values: typeof EMPTY) {
  const errors: Partial<Record<SignupField, string>> = {};
  if (!values.name.trim()) errors.name = "Name is required.";
  if (!values.email.trim()) errors.email = "Email is required.";
  else if (!EMAIL_RE.test(values.email.trim())) errors.email = "Enter a valid email address.";
  if (!values.password) errors.password = "Password is required.";
  else if (values.password.length < 8) errors.password = "Password must be at least 8 characters.";
  if (values.password !== values.confirm) errors.confirm = "Passwords do not match.";
  if (!values.constituency.trim()) errors.constituency = "Constituency is required.";
  return errors;
}

export function useSignupForm() {
  const router = useRouter();
  const queryClient = useQueryClient();
  const [values, setValues] = useState(EMPTY);
  const [errors, setErrors] = useState<Partial<Record<SignupField, string>>>({});

  const signup = useMutation({
    mutationFn: () =>
      authApi.signup({
        name: values.name.trim(),
        email: values.email.trim(),
        password: values.password,
        constituency: values.constituency.trim(),
      }),
    onSuccess: (user) => {
      clearOfflineData();
      queryClient.setQueryData(meKey, user);
      router.replace("/dashboard");
    },
  });

  const setField = (field: SignupField, value: string) => {
    setValues((v) => ({ ...v, [field]: value }));
    setErrors((e) => ({ ...e, [field]: undefined }));
    if (signup.isError) signup.reset();
  };

  const conflict = signup.error instanceof ApiError && signup.error.status === 409 ? signup.error : null;
  const formError = signup.error && !conflict ? "Something went wrong. Please try again." : "";

  return {
    values,
    setField,
    errors: conflict ? { ...errors, email: conflict.message } : errors,
    formError,
    submit: (event: React.FormEvent) => {
      event.preventDefault();
      const next = validate(values);
      setErrors(next);
      if (Object.keys(next).length === 0) signup.mutate();
    },
    isSubmitting: signup.isPending || signup.isSuccess,
  };
}
