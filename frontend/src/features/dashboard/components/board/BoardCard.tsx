"use client";
import { useRouter } from "next/navigation";
import { memo, type ReactNode } from "react";
import { Ellipsis, MapPin, UserRound, type LucideIcon } from "lucide-react";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { useStaffTaskModal } from "@/features/tasks/hooks/useStaffTaskModal";
import { cn } from "@/lib/utils";

export type BoardAction = { label: string; icon: LucideIcon; onClick: () => void; disabled?: boolean };
type Props = { title: string; meta?: ReactNode; href?: string; taskId?: number; badge?: ReactNode; footer?: ReactNode; trailing?: ReactNode; actions?: BoardAction[]; tone?: "danger" | "muted"; className?: string; onNavigate?: (event: React.MouseEvent) => void };

export const BOARD_BADGE_CLASS = "px-2 py-1 text-[length:var(--text-board-badge)] leading-none";

export function BoardBooth({ number }: { number: number }) {
  return <span className="flex items-center gap-1 whitespace-nowrap text-xs text-text-subtle"><MapPin className="size-3" aria-hidden />Booth {number}</span>;
}

export function BoardAvatar({ name, village }: { name: string | null; village: string }) {
  const label = name ? `${name} · ${village}` : `Unassigned · ${village}`;
  return <Avatar size="sm" title={label} aria-label={label} className="bg-neutral-subtle">
    <AvatarFallback className="text-[length:var(--text-board-badge)]">{name ? name.slice(0, 2).toUpperCase() : <UserRound className="size-4" aria-hidden />}</AvatarFallback>
  </Avatar>;
}

/** A whole-card detail target with sibling action buttons, avoiding nested controls. */
export const BoardCard = memo(function BoardCard({ title, meta, href, taskId, badge, footer, trailing, actions, tone, className, onNavigate }: Props) {
  const router = useRouter();
  const { openTask, warmTask } = useStaffTaskModal();
  const activate = (target: HTMLElement) => {
    if (taskId !== undefined) openTask(taskId, target);
    else if (href) router.push(href);
  };
  const navigate = (event: React.MouseEvent<HTMLElement>) => {
    onNavigate?.(event);
    if (!event.defaultPrevented) activate(event.currentTarget);
  };
  return (
    <article role={taskId !== undefined || href ? "link" : undefined} tabIndex={taskId !== undefined || href ? 0 : undefined}
      aria-label={taskId !== undefined ? `Open task: ${title}` : href ? `Open ${title}` : undefined}
      draggable={false} onPointerEnter={() => { if (taskId !== undefined) warmTask(taskId); }}
      onClick={taskId !== undefined || href ? navigate : undefined}
      onKeyDown={(event) => { if (event.key === "Enter" && (taskId !== undefined || href)) { event.preventDefault(); activate(event.currentTarget); } }}
      className={cn("group relative cursor-pointer rounded-lg border border-border bg-surface p-3 transition-[border-color,box-shadow] hover:border-border-strong hover:bg-surface hover:shadow-[var(--shadow-card)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus", tone === "muted" && "text-text-subtle", className)}>
      {!!actions?.length && <div className="absolute right-2 top-2 z-20" onPointerDown={(event) => event.stopPropagation()} onClick={(event) => event.stopPropagation()}>
        <div className="board-desktop-actions flex gap-1 opacity-0 pointer-events-none transition-opacity group-hover:pointer-events-auto group-hover:opacity-100 group-focus-within:pointer-events-auto group-focus-within:opacity-100">
          {actions.map(({ label, icon: Icon, onClick, disabled }) => <Tooltip key={label}>
            <TooltipTrigger render={<Button type="button" size="icon-sm" variant="ghost" aria-label={label} disabled={disabled} onClick={onClick} />}><Icon className="size-4" aria-hidden /></TooltipTrigger>
            <TooltipContent>{label}</TooltipContent>
          </Tooltip>)}
        </div>
        <div className="board-touch-actions"><DropdownMenu>
          <DropdownMenuTrigger render={<Button type="button" size="icon" variant="ghost" aria-label={`Actions for ${title}`} />}><Ellipsis className="size-4" aria-hidden /></DropdownMenuTrigger>
          <DropdownMenuContent align="end" className="w-auto shadow-none">
            {actions.map(({ label, icon: Icon, onClick, disabled }) => <DropdownMenuItem key={label} disabled={disabled} onClick={onClick}><Icon className="size-4" aria-hidden />{label}</DropdownMenuItem>)}
          </DropdownMenuContent>
        </DropdownMenu></div>
      </div>}
      <div className="pointer-events-none relative flex items-start justify-between gap-2">
        <h4 className={cn("min-w-0 line-clamp-2 text-sm font-medium leading-5 text-text", tone === "muted" && "text-text-subtle")}>{title}</h4>
        <span className={cn("shrink-0", !!actions?.length && "group-hover:opacity-0 group-focus-within:opacity-0")}>{badge}</span>
      </div>
      {meta && <div className="pointer-events-none relative mt-2 text-xs leading-4 text-text-subtle">{meta}</div>}
      {(footer || trailing) && <div className="pointer-events-none relative z-10 mt-2 flex items-center justify-between gap-1">
        <div className="min-w-0 text-xs text-text-subtle">{footer}</div>
        {trailing && <div className="ml-auto shrink-0">{trailing}</div>}
      </div>}
    </article>
  );
});
