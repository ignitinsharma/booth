import Link from "next/link";
import { PanelLeftClose, PanelLeftOpen } from "lucide-react";
import { IconButton } from "@/components/ui/icon-button";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";
import { BADGE_TEXT, type NavLink } from "@/config/nav";
import { cn } from "@/lib/utils";

type Props = {
  items: NavLink[];
  adminItems: NavLink[];
  /** Expanded shows labels; collapsed is the icon-only rail. */
  expanded: boolean;
  onToggle: () => void;
};

function badgeText(item: NavLink) {
  return item.count ? `${item.count} ${BADGE_TEXT[item.badge!]}` : "";
}

function RailItem({ item, expanded }: { item: NavLink; expanded: boolean }) {
  const badge = badgeText(item);

  if (expanded) {
    return (
      <Link
        href={item.href}
        aria-current={item.active ? "page" : undefined}
        className={cn(
          "flex h-11 items-center gap-3 rounded-pill px-3 text-sm font-medium text-ink-muted transition-colors hover:bg-surface hover:text-ink",
          "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-dark",
          item.active && "bg-dark text-dark-foreground hover:bg-dark hover:text-dark-foreground"
        )}
      >
        <item.icon size={22} strokeWidth={1.75} className="shrink-0" />
        <span className="truncate">{item.label}</span>
        {badge && (
          <span className="ml-auto shrink-0 rounded-pill bg-tint-peach px-2 py-0.5 text-xs text-data-red">{badge}</span>
        )}
      </Link>
    );
  }

  const label = badge ? `${item.label} · ${badge}` : item.label;
  return (
    <Tooltip>
      <TooltipTrigger
        render={
          <IconButton
            href={item.href}
            icon={item.icon}
            label={label}
            size="lg"
            variant={item.active ? "dark" : "ghost"}
            dot={item.count > 0}
            aria-current={item.active ? "page" : undefined}
          />
        }
      />
      <TooltipContent side="right">{label}</TooltipContent>
    </Tooltip>
  );
}

type SectionProps = { title: string; items: NavLink[]; expanded: boolean; divider?: boolean };

function Section({ title, items, expanded, divider }: SectionProps) {
  return (
    <div className={cn("flex flex-col gap-3", !expanded && "items-center")}>
      {expanded ? (
        <p className="px-3 text-xs font-medium tracking-wide text-ink-subtle uppercase">{title}</p>
      ) : (
        divider && <span className="h-px w-6 bg-border" aria-hidden />
      )}
      {items.map((item) => <RailItem key={item.href} item={item} expanded={expanded} />)}
    </div>
  );
}

/** Desktop navigation: an icon rail that expands to show labels (DESIGN.md §7 SidebarRail). */
export function SidebarRail({ items, adminItems, expanded, onToggle }: Props) {
  return (
    <nav
      aria-label="Main"
      className={cn(
        "sticky top-6 flex flex-col gap-3 overflow-hidden transition-[width] duration-300 ease-out",
        expanded ? "w-56" : "w-11"
      )}
    >
      <IconButton
        icon={expanded ? PanelLeftClose : PanelLeftOpen}
        label={expanded ? "Collapse sidebar" : "Expand sidebar"}
        aria-expanded={expanded}
        variant="outline"
        size="lg"
        onClick={onToggle}
        className={cn("shrink-0", expanded && "self-end")}
      />
      <Section title="Operations" items={items} expanded={expanded} />
      {adminItems.length > 0 && <Section title="Super admin" items={adminItems} expanded={expanded} divider />}
    </nav>
  );
}
