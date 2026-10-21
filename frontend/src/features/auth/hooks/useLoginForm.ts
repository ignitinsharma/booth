"use client";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useRouter, useSearchParams } from "next/navigation";
import { useEffect, useState } from "react";
import { authApi, meKey } from "../api";
import type { Me } from "../types";
import { clearOfflineData } from "@/lib/offline-cache";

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

  // already signed in: go straight on
  const { data: me } = useQuery({ queryKey: meKey, queryFn: authApi.me, retry: false });
  useEffect(() => {
    if (me) router.replace(home(me, next));
  }, [me, next, router]);

  const login = useMutation({
    mutationFn: () => authApi.login(identifier, password),
    onSuccess: (user) => {
      clearOfflineData(); // a different person may be signing in on this phone
      queryClient.setQueryData(meKey, user); // the shell renders without another request
      router.replace(home(user, next));
    },
  });

  return {
    identifier,
    password,
    setIdentifier,
    setPassword,
    submit: (event: React.FormEvent) => {
      event.preventDefault();
      login.mutate();
    },
    isSubmitting: login.isPending || login.isSuccess,
    error: login.error?.message ?? "",
  };
}
