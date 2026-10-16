"use client";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useRouter } from "next/navigation";
import { authApi } from "../api";
import { clearOfflineData } from "@/lib/offline-cache";

export function useLogout() {
  const router = useRouter();
  const queryClient = useQueryClient();
  const { mutate } = useMutation({
    mutationFn: authApi.logout,
    onSuccess: () => {
      queryClient.clear(); // drop the previous user's data
      clearOfflineData();
      router.replace("/login");
    },
  });
  return () => mutate();
}
