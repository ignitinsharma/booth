"use client";

import type { ComponentProps } from "react";
import { Button } from "@/components/ui/button";
import { usePrefetchOnIntent } from "@/hooks/usePrefetchOnIntent";
import { preloadModal } from "@/lib/modal-registry";
import { useModalStore } from "@/lib/modal-store";
import { adminApi } from "../api";
import { importOptionsQuery } from "../import-options";

type Props = Omit<ComponentProps<typeof Button>, "onClick">;

export function ImportButton({ onPointerEnter, onFocus, onTouchStart, ...props }: Props) {
  const open = useModalStore((s) => s.open);
  const options = importOptionsQuery();
  const warm = usePrefetchOnIntent(options.queryKey, adminApi.users);
  const preload = () => { preloadModal("importData"); warm.onPointerEnter(); };
  return <Button {...props}
    onPointerEnter={(event) => { preload(); onPointerEnter?.(event); }}
    onFocus={(event) => { preload(); onFocus?.(event); }}
    onTouchStart={(event) => { preload(); onTouchStart?.(event); }}
    onClick={(event) => open("importData", {}, event.currentTarget)} />;
}
