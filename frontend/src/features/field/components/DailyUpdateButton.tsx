"use client";

import type { ComponentProps } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { Button } from "@/components/ui/button";
import { preloadModal } from "@/lib/modal-registry";
import { useModalStore } from "@/lib/modal-store";
import { dailyOptionsQuery } from "../daily-options";

type Props = Omit<ComponentProps<typeof Button>, "onClick">;

export function DailyUpdateButton({ onPointerEnter, onFocus, onTouchStart, ...props }: Props) {
  const open = useModalStore((s) => s.open);
  const queryClient = useQueryClient();
  const warm = () => {
    preloadModal("dailyUpdate");
    void queryClient.prefetchQuery(dailyOptionsQuery());
  };
  return <Button {...props}
    onPointerEnter={(event) => { warm(); onPointerEnter?.(event); }}
    onFocus={(event) => { warm(); onFocus?.(event); }}
    onTouchStart={(event) => { warm(); onTouchStart?.(event); }}
    onClick={(event) => open("dailyUpdate", {}, event.currentTarget)} />;
}
