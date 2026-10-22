"use client";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { ApiError } from "@/lib/api";
import { clearOfflineData } from "@/lib/offline-cache";
import { authApi, meKey } from "../api";

const EMPTY = { name: "", phone: "", email: "", password: "", confirm: "", constituency: "" };
const EMAIL_RE = /^[^@\s]+@[^@\s]+\.[^@\s]+$/;
export type SignupField = keyof typeof EMPTY;
const FOCUS_ORDER: SignupField[] = ["name", "phone", "email", "constituency", "password", "confirm"];

function validate(values: typeof EMPTY) {
  const errors: Partial<Record<SignupField, string>> = {};
  if (!values.name.trim()) errors.name = "Name is required.";
  if (!values.phone.replace(/\D/g, "")) errors.phone = "Phone number is required.";
  else if (values.phone.replace(/\D/g, "").length < 10) errors.phone = "Enter a 10-digit phone number.";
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
        phone: values.phone.trim(),
        email: values.email.trim(),
        password: values.password,
        constituency: values.constituency.trim(),
      }),
    onSuccess: (user) => {
      clearOfflineData();
      queryClient.setQueryData(meKey, user);
      router.replace("/dashboard");
    },
    onError: (error) => {
      if (error instanceof ApiError && error.status === 409) {
        const field = error.message === "An account with this phone number already exists." ? "phone"
          : error.message === "An account with this email already exists." ? "email" : null;
        if (field) document.getElementById(field)?.focus();
      }
    },
  });

  const setField = (field: SignupField, value: string) => {
    setValues((v) => ({ ...v, [field]: value }));
    setErrors((e) => ({ ...e, [field]: undefined }));
    if (signup.isError) signup.reset();
  };

  const conflict = signup.error instanceof ApiError && signup.error.status === 409 ? signup.error : null;
  const conflictField: SignupField | null = conflict?.message === "An account with this phone number already exists." ? "phone"
    : conflict?.message === "An account with this email already exists." ? "email" : null;
  const formError = conflict && !conflictField ? conflict.message
    : signup.error && !conflict ? "Something went wrong. Please try again." : "";

  return {
    values,
    setField,
    errors: conflict && conflictField ? { ...errors, [conflictField]: conflict.message } : errors,
    formError,
    submit: (event: React.FormEvent) => {
      event.preventDefault();
      const next = validate(values);
      setErrors(next);
      const firstInvalid = FOCUS_ORDER.find((field) => next[field]);
      if (firstInvalid) document.getElementById(firstInvalid)?.focus();
      else signup.mutate();
    },
    isSubmitting: signup.isPending || signup.isSuccess,
  };
}
