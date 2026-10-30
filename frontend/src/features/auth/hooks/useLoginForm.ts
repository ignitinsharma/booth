"use client";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useRouter, useSearchParams } from "next/navigation";
import { useEffect, useState } from "react";
import { authApi, meKey } from "../api";
import type { Me } from "../types";
import { clearOfflineData } from "@/lib/offline-cache";
import { ApiError } from "@/lib/api";
import { toastManager } from "@/components/ui/ToastProvider";
import { resetBlockedQueue } from "@/features/field/offline/queue";

/** Only same-site paths, so ?next= can't send people to another website. */
function safeNext(next: string | null) {
  return next && next.startsWith("/") && !next.startsWith("//") && !next.startsWith("/login")
    && !next.startsWith("/admin/login") ? next : null;
}

/** Where to go after signing in: ?next= if given, else the field app for field people and the dashboard for staff. */
const home = (user: Me, next: string | null) => next ?? (user.role === "field" ? "/user" : "/dashboard");

export function useLoginForm() {
  const router = useRouter();
  const queryClient = useQueryClient();
  const next = safeNext(useSearchParams().get("next"));
  const [identifier, setIdentifier] = useState("");
  const [password, setPassword] = useState("");
  const [errors, setErrors] = useState<{ identifier?: string; password?: string }>({});

  // already signed in: go straight on
  const { data: me } = useQuery({ queryKey: meKey, queryFn: authApi.me, retry: false });
  useEffect(() => {
    if (me) router.replace(home(me, next));
  }, [me, next, router]);

  const login = useMutation({
    mutationFn: () => authApi.login(identifier, password),
    onSuccess: (user) => {
      clearOfflineData(); // a different person may be signing in on this phone
      resetBlockedQueue(user.id);
      queryClient.setQueryData(meKey, user); // the shell renders without another request
      router.replace(home(user, next));
    },
    onError: (error) => {
      if (error instanceof ApiError && error.code === "account_deactivated") {
        toastManager.add({ title: "This account has been deactivated. Ask your admin to activate it.", type: "error" });
      }
    },
  });

  return {
    identifier,
    password,
    setIdentifier: (value: string) => {
      setIdentifier(value);
      setErrors((current) => ({ ...current, identifier: undefined }));
      if (login.isError) login.reset();
    },
    setPassword: (value: string) => {
      setPassword(value);
      setErrors((current) => ({ ...current, password: undefined }));
      if (login.isError) login.reset();
    },
    errors,
    submit: (event: React.FormEvent) => {
      event.preventDefault();
      const next = {
        identifier: identifier.trim() ? undefined : "This field is required.",
        password: password ? undefined : "Password is required.",
      };
      setErrors(next);
      if (next.identifier || next.password) {
        document.getElementById(next.identifier ? "identifier" : "password")?.focus();
        return;
      }
      login.mutate();
    },
    isSubmitting: login.isPending || login.isSuccess,
    error: login.error?.message ?? "",
  };
}
