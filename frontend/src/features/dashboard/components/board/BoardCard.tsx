"use client";
import Link from "next/link";
import { memo, type ReactNode } from "react";
import { TaskDetailLink } from "@/features/tasks/components/TaskDetailLink";

type Props = { title: string; meta: string; href?: string; taskId?: number; badge?: ReactNode; footer?: ReactNode; actions?: ReactNode };

/** A whole-card detail target with sibling action buttons, avoiding nested controls. */
export const BoardCard = memo(function BoardCard({ title, meta, href, taskId, badge, footer, actions }: Props) {
  const targetClass = "absolute inset-0 rounded-xl focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus";
  return (
    <article className="relative rounded-xl border border-border bg-surface p-4 transition-colors hover:border-border-strong">
      {taskId !== undefined
        ? <TaskDetailLink id={taskId} className={targetClass} ariaLabel={`Open task: ${title}`}><span className="sr-only">Open task</span></TaskDetailLink>
        : href && <Link href={href} className={targetClass} aria-label={`Open ${title}`} />}
      <div className="pointer-events-none relative flex items-start justify-between gap-2">
        <h4 className="min-w-0 line-clamp-2 text-sm font-semibold text-text">{title}</h4>
        {badge}
      </div>
      <p className="pointer-events-none relative mt-2 text-xs leading-relaxed text-text-subtle">{meta}</p>
      {(footer || actions) && <div className="relative z-10 mt-3 flex flex-wrap items-center justify-between gap-2 border-t border-border pt-3">
        <div className="min-w-0 text-xs text-text-subtle">{footer}</div>
        {actions && <div className="flex flex-wrap gap-1">{actions}</div>}
      </div>}
    </article>
  );
});
