"use client";
import { useQuery } from "@tanstack/react-query";
import { useMe } from "@/features/auth/hooks/useMe";
import { adminApi } from "../api";

export type Grant = { kind: "yes" | "no" | "limited"; text: string };

const grant = (g: boolean | string): Grant => (g === true ? { kind: "yes", text: "Yes" } : g === false ? { kind: "no", text: "No" } : { kind: "limited", text: g });

export function usePermissions() {
  const { me } = useMe();
  const isAdmin = me?.role === "admin";
  // the matrix only changes with a deploy, so there's no need to refetch it
  const { data, isPending, error, refetch } = useQuery({ queryKey: ["admin-permissions"], queryFn: adminApi.permissions, enabled: isAdmin, staleTime: Infinity });

  return {
    isForbidden: !!me && !isAdmin,
    isLoading: !me || (isAdmin && isPending),
    error: error?.message ?? "",
    retry: () => refetch(),
    roles: data?.roles ?? [],
    rows: (data?.rows ?? []).map((r) => ({
      key: r.key,
      label: r.label,
      cells: (data?.roles ?? []).map((role) => ({ role: role.key, roleLabel: role.label, ...grant(r.grants[role.key]) })),
    })),
  };
}
