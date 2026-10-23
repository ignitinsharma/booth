"use client";

import type { ReactNode } from "react";
import { useStaffTaskModal } from "../hooks/useStaffTaskModal";

export function TaskDetailLink({ id, children, className, ariaLabel }: { id: number; children: ReactNode; className?: string; ariaLabel?: string }) {
  const { openTask, warmTask } = useStaffTaskModal();
  const warm = () => warmTask(id);
  return <button type="button" className={className} aria-label={ariaLabel}
    onPointerEnter={warm} onFocus={warm} onTouchStart={warm}
    onClick={(event) => openTask(id, event.currentTarget)}>{children}</button>;
}
