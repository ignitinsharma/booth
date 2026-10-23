"use client";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useRouter } from "next/navigation";
import { authApi, meKey } from "../api";
import type { Me } from "../types";
import { clearOfflineData } from "@/lib/offline-cache";
import { useModalStore } from "@/lib/modal-store";

export function useLogout() {
  const router = useRouter();
  const queryClient = useQueryClient();
  const { mutate } = useMutation({
    mutationFn: authApi.logout,
    onSuccess: () => {
      useModalStore.getState().close();
      const me = queryClient.getQueryData<Me>(meKey);
      queryClient.clear(); // drop the previous user's data
      clearOfflineData();
      router.replace(me?.role === "admin" ? "/admin/login" : "/login");
    },
  });
  return () => mutate();
}
