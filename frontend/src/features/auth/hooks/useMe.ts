"use client";
import { useQuery } from "@tanstack/react-query";
import { useRouter } from "next/navigation";
import { useEffect } from "react";
import { useCallback } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { ApiError } from "@/lib/api";
import { clearOfflineData } from "@/lib/offline-cache";
import { toastManager } from "@/components/ui/ToastProvider";
import { authApi, meKey } from "../api";
import type { Permission } from "../types";

let deactivationHandled = false;

/** The logged-in user. Sends the browser to login when the session is missing or expired. */
export function useMe() {
  const router = useRouter();
  const queryClient = useQueryClient();
  const { data: me, error, isPending } = useQuery({ queryKey: meKey, queryFn: authApi.me });
  const unauthenticated = error instanceof ApiError && error.status === 401;
  const deactivated = error instanceof ApiError && error.code === "account_deactivated";

  const handleDeactivation = useCallback(() => {
    if (deactivationHandled) return;
    deactivationHandled = true;
    queryClient.clear();
    clearOfflineData();
    toastManager.add({ title: "This account has been deactivated. Ask your admin to activate it.", type: "error" });
    router.replace(me?.role === "admin" ? "/admin/login" : "/login");
  }, [me?.role, queryClient, router]);

  useEffect(() => {
    window.addEventListener("boothops-account-deactivated", handleDeactivation);
    return () => window.removeEventListener("boothops-account-deactivated", handleDeactivation);
  }, [handleDeactivation]);

  useEffect(() => {
    if (me) deactivationHandled = false;
    if (deactivated) handleDeactivation();
    else if (unauthenticated) router.replace(`/login?next=${encodeURIComponent(window.location.pathname)}`);
  }, [me, unauthenticated, deactivated, handleDeactivation, router]);

  return {
    me,
    isLoading: isPending,
    can: (permission: Permission) => !!me?.permissions.includes(permission),
  };
}
