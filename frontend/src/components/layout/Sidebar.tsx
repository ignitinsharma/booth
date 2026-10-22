import Link from "next/link";
import { ChevronsLeft, ChevronsRight } from "lucide-react";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";
import { BADGE_TEXT, type NavLink } from "@/config/nav";
import { cn } from "@/lib/utils";

type Props = {
  campaign?: string;
  roleLabel?: string;
  items: NavLink[];
  adminItems: NavLink[];
  /** Expanded shows labels (240px); collapsed is a 64px icon rail. */
  expanded: boolean;
  /** Omit inside a drawer: no collapse control is shown. */
  onToggle?: () => void;
  /** Called when a nav link is clicked (the drawer uses it to close). */
  onNavigate?: () => void;
  className?: string;
};

function badgeText(item: NavLink) {
  return item.count ? `${item.count} ${BADGE_TEXT[item.badge!]}` : "";
}

function SidebarItem({ item, expanded, onNavigate }: { item: NavLink; expanded: boolean; onNavigate?: () => void }) {
  const badge = badgeText(item);
  const label = expanded ? undefined : badge ? `${item.label}, ${badge}` : item.label;
  const className = cn(
    "relative flex h-8 items-center gap-3 rounded-md text-sm font-semibold text-text-subtle transition-colors hover:bg-surface-hover hover:text-text",
    "focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-focus",
    expanded ? "px-3" : "w-10 justify-center",
    item.active && "bg-primary-subtle text-primary-subtle-text hover:bg-primary-subtle hover:text-primary-subtle-text"
  );
  const body = (
    <>
      {item.active && <span className="absolute inset-y-1 left-0 w-0.5 rounded-full bg-primary" aria-hidden />}
      <item.icon size={20} strokeWidth={1.75} className="shrink-0" />
      {expanded && <span className="truncate">{item.label}</span>}
      {expanded && item.count > 0 && (
        <span title={badge} className="ml-auto rounded-full bg-danger-subtle px-1.5 text-xs leading-5 font-semibold tabular-nums text-danger-subtle-text">
          {item.count}
        </span>
      )}
      {!expanded && item.count > 0 && <span className="absolute top-1 right-1.5 size-2 rounded-full bg-danger ring-2 ring-surface" aria-hidden />}
    </>
  );
  const link = item.onSelect ? (
    <button
      type="button"
      onClick={(e) => {
        onNavigate?.();
        item.onSelect!(e.currentTarget);
      }}
      aria-label={label}
      aria-haspopup="dialog"
      className={className}
    >
      {body}
    </button>
  ) : (
    <Link href={item.href} onClick={onNavigate} aria-current={item.active ? "page" : undefined} aria-label={label} className={className}>
      {body}
    </Link>
  );
  if (expanded) return link;
  return (
    <Tooltip>
      <TooltipTrigger render={link} />
      <TooltipContent side="right">{badge ? `${item.label} · ${badge}` : item.label}</TooltipContent>
    </Tooltip>
  );
}

function Group({ title, items, expanded, first, onNavigate }: { title: string; items: NavLink[]; expanded: boolean; first?: boolean; onNavigate?: () => void }) {
  return (
    <div className={cn("flex flex-col gap-0.5", !expanded && "items-center")}>
      {expanded ? (
        <p className="px-3 pt-4 pb-1 text-[11px] font-bold tracking-wide text-text-subtlest uppercase">{title}</p>
      ) : (
        !first && <span className="my-3 h-px w-6 bg-border" aria-hidden />
      )}
      {items.map((item) => <SidebarItem key={item.href} item={item} expanded={expanded} onNavigate={onNavigate} />)}
    </div>
  );
}

/** Labeled Jira-style sidebar (DESIGN.md §7) that collapses to a 64px icon rail. */
export function Sidebar({ campaign, roleLabel, items, adminItems, expanded, onToggle, onNavigate, className }: Props) {
  return (
    <nav
      aria-label="Main"
      className={cn("flex h-full flex-col overflow-hidden transition-[width] duration-200 ease-out", expanded ? "w-60" : "w-16", className)}
    >
      <div className={cn("flex-1 overflow-y-auto py-3", expanded ? "px-3" : "px-2")}>
        {expanded && campaign && (
          <div className="mb-1 px-3">
            <p className="truncate text-sm font-semibold text-text">{campaign}</p>
            {roleLabel && <p className="text-xs text-text-subtlest">{roleLabel}</p>}
          </div>
        )}
        <Group title="Campaign" items={items} expanded={expanded} first onNavigate={onNavigate} />
        {adminItems.length > 0 && <Group title="Admin" items={adminItems} expanded={expanded} onNavigate={onNavigate} />}
      </div>
      {onToggle && (
        <div className={cn("border-t border-border p-2", !expanded && "flex justify-center")}>
          <button
            type="button"
            onClick={onToggle}
            aria-expanded={expanded}
            aria-label={expanded ? "Collapse sidebar" : "Expand sidebar"}
            className={cn(
              "flex h-8 items-center gap-2 rounded-md text-sm text-text-subtle transition-colors hover:bg-surface-hover hover:text-text focus-visible:outline-2 focus-visible:outline-focus",
              expanded ? "w-full px-3" : "w-10 justify-center"
            )}
          >
            {expanded ? <ChevronsLeft size={18} strokeWidth={1.75} /> : <ChevronsRight size={18} strokeWidth={1.75} />}
            {expanded && "Collapse"}
          </button>
        </div>
      )}
    </nav>
  );
}
