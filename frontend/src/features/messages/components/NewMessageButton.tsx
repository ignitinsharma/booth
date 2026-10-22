"use client";

import type { ComponentProps } from "react";
import { Button } from "@/components/ui/button";
import { usePrefetchOnIntent } from "@/hooks/usePrefetchOnIntent";
import { preloadModal } from "@/lib/modal-registry";
import { useModalStore, type ModalProps } from "@/lib/modal-store";
import { messagesApi } from "../api";
import { messageOptionsQuery } from "../message-options";

type Props = Omit<ComponentProps<typeof Button>, "onClick"> & { context?: ModalProps["newMessage"] };

export function NewMessageButton({ context = {}, onPointerEnter, onFocus, onTouchStart, ...props }: Props) {
  const open = useModalStore((s) => s.open);
  const options = messageOptionsQuery();
  const warm = usePrefetchOnIntent(options.queryKey, messagesApi.newOptions);
  const preload = () => { preloadModal("newMessage"); warm.onPointerEnter(); };
  return <Button {...props}
    onPointerEnter={(event) => { preload(); onPointerEnter?.(event); }}
    onFocus={(event) => { preload(); onFocus?.(event); }}
    onTouchStart={(event) => { preload(); onTouchStart?.(event); }}
    onClick={(event) => open("newMessage", context, event.currentTarget)} />;
}
