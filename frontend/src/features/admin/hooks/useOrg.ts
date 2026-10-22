"use client";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { useMe } from "@/features/auth/hooks/useMe";
import { adminApi } from "../api";

export function useOrg() {
  const queryClient = useQueryClient();
  const { me } = useMe();
  const isAdmin = me?.role === "admin";
  const { data, isPending, error, refetch } = useQuery({ queryKey: ["admin-org"], queryFn: adminApi.org, enabled: isAdmin });
  // null = untouched, so the field shows the saved name until the admin types
  const [name, setName] = useState<string | null>(null);
  const [newName, setNewName] = useState("");

  const refresh = () => queryClient.invalidateQueries({ queryKey: ["admin-org"] });
  const rename = useMutation({
    mutationFn: (value: string) => adminApi.renameOrg(value),
    onSuccess: async () => {
      await refresh();
      setName(null);
    },
  });
  const add = useMutation({
    mutationFn: (value: string) => adminApi.addConstituency(value),
    onSuccess: async () => {
      await refresh();
      setNewName("");
    },
  });

  const shownName = name ?? data?.name ?? "";
  const nameChanged = shownName.trim() !== "" && shownName.trim() !== data?.name;

  return {
    isForbidden: !!me && !isAdmin,
    isLoading: !me || (isAdmin && isPending),
    error: error?.message ?? "",
    retry: () => refetch(),
    isTenant: data?.is_tenant ?? false,
    totals: data?.totals,
    constituencies: data?.constituencies ?? [],

    name: shownName,
    setName: (value: string) => {
      if (rename.isError) rename.reset();
      setName(value);
    },
    canRename: nameChanged && !rename.isPending,
    isRenaming: rename.isPending,
    renameError: rename.error?.message ?? "",
    submitRename: (event: React.FormEvent) => {
      event.preventDefault();
      if (nameChanged) rename.mutate(shownName.trim());
    },

    newName,
    setNewName: (value: string) => {
      if (add.isError) add.reset();
      setNewName(value);
    },
    canAdd: newName.trim() !== "" && !add.isPending,
    isAdding: add.isPending,
    addError: add.error?.message ?? "",
    submitAdd: (event: React.FormEvent) => {
      event.preventDefault();
      if (newName.trim()) add.mutate(newName.trim());
    },
  };
}
