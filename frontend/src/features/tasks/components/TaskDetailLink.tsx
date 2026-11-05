"use client";

import type { MouseEventHandler, ReactNode } from "react";
import { useStaffTaskModal } from "../hooks/useStaffTaskModal";

export function TaskDetailLink({ id, children, className, ariaLabel, onClick }: { id: number; children: ReactNode; className?: string; ariaLabel?: string; onClick?: MouseEventHandler<HTMLButtonElement> }) {
  const { openTask, warmTask } = useStaffTaskModal();
  const warm = () => warmTask(id);
  return <button type="button" className={className} aria-label={ariaLabel}
    onPointerEnter={warm} onFocus={warm} onTouchStart={warm}
    onClick={(event) => { onClick?.(event); if (!event.defaultPrevented) openTask(id, event.currentTarget); }}>{children}</button>;
}
