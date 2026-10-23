"use client";

import { useQueryClient } from "@tanstack/react-query";
import { preloadModal } from "@/lib/modal-registry";
import { useModalStore } from "@/lib/modal-store";
import { fieldTaskDetailQuery } from "../field-task-detail-query";

export function useFieldTaskModal() {
  const open = useModalStore((s) => s.open);
  const queryClient = useQueryClient();
  return {
    openTask: (id: number, trigger?: HTMLElement | null) => open("fieldTaskDetail", { id }, trigger),
    warmTask: (id: number) => {
      preloadModal("fieldTaskDetail");
      void queryClient.prefetchQuery(fieldTaskDetailQuery(id));
    },
  };
}
