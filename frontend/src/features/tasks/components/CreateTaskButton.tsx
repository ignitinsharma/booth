"use client";

import type { ComponentProps } from "react";
import { Button } from "@/components/ui/button";
import { usePrefetchOnIntent } from "@/hooks/usePrefetchOnIntent";
import { preloadModal } from "@/lib/modal-registry";
import { useModalStore } from "@/lib/modal-store";
import { taskOptionsQuery, type TaskContext } from "../task-options";

type Props = Omit<ComponentProps<typeof Button>, "onClick"> & { context?: TaskContext };

export function CreateTaskButton({ context = {}, onPointerEnter, onFocus, onTouchStart, ...props }: Props) {
  const open = useModalStore((s) => s.open);
  const options = taskOptionsQuery(context);
  const warm = usePrefetchOnIntent(options.queryKey, options.queryFn);
  const preload = () => { preloadModal("createTask"); warm.onPointerEnter(); };
  return <Button {...props}
    onPointerEnter={(e) => { preload(); onPointerEnter?.(e); }}
    onFocus={(e) => { preload(); onFocus?.(e); }}
    onTouchStart={(e) => { preload(); onTouchStart?.(e); }}
    onClick={(e) => open("createTask", context, e.currentTarget)} />;
}
