"use client";
import { useQuery } from "@tanstack/react-query";
import { useRouter } from "next/navigation";
import { useEffect } from "react";
import { ApiError } from "@/lib/api";
import { authApi, meKey } from "../api";
import type { Permission } from "../types";

/** The logged-in user. Sends the browser to /login when the session is missing or expired. */
export function useMe() {
  const router = useRouter();
  const { data: me, error, isPending } = useQuery({ queryKey: meKey, queryFn: authApi.me });
  const unauthenticated = error instanceof ApiError && error.status === 401;

  useEffect(() => {
    if (unauthenticated) router.replace(`/login?next=${encodeURIComponent(window.location.pathname)}`);
  }, [unauthenticated, router]);

  return {
    me,
    isLoading: isPending,
    can: (permission: Permission) => !!me?.permissions.includes(permission),
  };
}
