import { IconButton } from "@/components/ui/icon-button";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";
import { BADGE_TEXT, type NavLink } from "@/config/nav";

type Props = { items: NavLink[]; adminItems: NavLink[] };

function RailItem({ item }: { item: NavLink }) {
  const label = item.count ? `${item.label} · ${item.count} ${BADGE_TEXT[item.badge!]}` : item.label;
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

/** Vertical icon-only navigation (DESIGN.md §7 SidebarRail). */
export function SidebarRail({ items, adminItems }: Props) {
  return (
    <nav aria-label="Main" className="sticky top-6 flex flex-col items-center gap-3">
      {items.map((item) => <RailItem key={item.href} item={item} />)}
      {adminItems.length > 0 && (
        <>
          <span className="h-px w-6 bg-border" aria-hidden />
          {adminItems.map((item) => <RailItem key={item.href} item={item} />)}
        </>
      )}
    </nav>
  );
}
