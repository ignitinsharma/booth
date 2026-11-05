"use client";
import type { ComponentProps } from "react";
import { Button } from "@/components/ui/button";
import { usePrefetchOnIntent } from "@/hooks/usePrefetchOnIntent";
import { preloadModal } from "@/lib/modal-registry";
import { useModalStore } from "@/lib/modal-store";
import { issueOptionsQuery } from "../issue-options";

type Props = Omit<ComponentProps<typeof Button>, "onClick"> & { boothId?: number };

export function CreateIssueButton({ boothId, onPointerEnter, onFocus, onTouchStart, ...props }: Props) {
  const open = useModalStore((state) => state.open);
  const options = issueOptionsQuery();
  const warm = usePrefetchOnIntent(options.queryKey, options.queryFn);
  const preload = () => { preloadModal("createIssue"); warm.onPointerEnter(); };
  return <Button {...props}
    onPointerEnter={(event) => { preload(); onPointerEnter?.(event); }}
    onFocus={(event) => { preload(); onFocus?.(event); }}
    onTouchStart={(event) => { preload(); onTouchStart?.(event); }}
    onClick={(event) => open("createIssue", boothId ? { boothId } : {}, event.currentTarget)} />;
}
