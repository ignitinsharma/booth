"use client";

import type { ComponentProps } from "react";
import { Button } from "@/components/ui/button";
import { preloadModal } from "@/lib/modal-registry";
import { useModalStore } from "@/lib/modal-store";

type Props = Omit<ComponentProps<typeof Button>, "onClick">;

/** Shared staff and field password trigger. */
export function ChangePasswordButton({ onPointerEnter, onFocus, onTouchStart, ...props }: Props) {
  const open = useModalStore((s) => s.open);
  const warm = () => preloadModal("changePassword");
  return <Button {...props}
    onPointerEnter={(event) => { warm(); onPointerEnter?.(event); }}
    onFocus={(event) => { warm(); onFocus?.(event); }}
    onTouchStart={(event) => { warm(); onTouchStart?.(event); }}
    onClick={(event) => open("changePassword", {}, event.currentTarget)} />;
}
