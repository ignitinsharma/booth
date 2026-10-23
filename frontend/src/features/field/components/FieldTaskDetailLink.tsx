"use client";

import type { ReactNode } from "react";
import { useFieldTaskModal } from "../hooks/useFieldTaskModal";

export function FieldTaskDetailLink({ id, children, className, ariaLabel }: { id: number; children?: ReactNode; className?: string; ariaLabel?: string }) {
  const { openTask, warmTask } = useFieldTaskModal();
  return <button type="button" className={className} aria-label={ariaLabel}
    onPointerEnter={() => warmTask(id)} onFocus={() => warmTask(id)} onTouchStart={() => warmTask(id)}
    onClick={(event) => openTask(id, event.currentTarget)}>{children}</button>;
}
