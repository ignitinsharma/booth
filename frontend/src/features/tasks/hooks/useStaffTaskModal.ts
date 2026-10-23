"use client";

import { useQueryClient } from "@tanstack/react-query";
import { preloadModal } from "@/lib/modal-registry";
import { useModalStore } from "@/lib/modal-store";
import { taskDetailQuery } from "../task-detail-query";

export function useStaffTaskModal() {
  const open = useModalStore((s) => s.open);
  const queryClient = useQueryClient();
  return {
    openTask: (id: number, trigger?: HTMLElement | null) => open("taskDetail", { id }, trigger),
    warmTask: (id: number) => {
      preloadModal("taskDetail");
      void queryClient.prefetchQuery(taskDetailQuery(id));
    },
  };
}
