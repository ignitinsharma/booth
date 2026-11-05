"use client";
import Link from "next/link";
import { memo, type ReactNode } from "react";
import { TaskDetailLink } from "@/features/tasks/components/TaskDetailLink";
import { cn } from "@/lib/utils";

type Props = { title: string; meta: ReactNode; href?: string; taskId?: number; leading?: ReactNode; badge?: ReactNode; footer?: ReactNode; actions?: ReactNode; tone?: "danger" | "muted"; className?: string; onNavigate?: (event: React.MouseEvent) => void };

/** A whole-card detail target with sibling action buttons, avoiding nested controls. */
export const BoardCard = memo(function BoardCard({ title, meta, href, taskId, leading, badge, footer, actions, tone, className, onNavigate }: Props) {
  const targetClass = "absolute inset-0 rounded-xl focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus";
  return (
    <article className={cn("relative rounded-xl border border-border bg-surface p-3 transition-colors hover:border-border-strong hover:bg-surface-hover focus-within:border-primary", tone === "danger" && "border-l-2 border-l-danger", tone === "muted" && "opacity-75", className)}>
      {taskId !== undefined
        ? <TaskDetailLink id={taskId} className={targetClass} ariaLabel={`Open task: ${title}`} onClick={onNavigate}><span className="sr-only">Open task</span></TaskDetailLink>
        : href && <Link href={href} className={targetClass} aria-label={`Open ${title}`} onClick={onNavigate} />}
      {leading && <div className="pointer-events-none relative mb-2">{leading}</div>}
      <div className="pointer-events-none relative flex items-start justify-between gap-2">
        <h4 className="min-w-0 line-clamp-2 text-sm font-semibold text-text">{title}</h4>
        {badge}
      </div>
      <div className="pointer-events-none relative mt-2 text-xs leading-relaxed text-text-subtle">{meta}</div>
      {(footer || actions) && <div className="relative z-10 mt-3 flex flex-wrap items-center justify-between gap-2 border-t border-border pt-3">
        <div className="min-w-0 text-xs text-text-subtle">{footer}</div>
        {actions && <div className="flex flex-wrap gap-1">{actions}</div>}
      </div>}
    </article>
  );
});
