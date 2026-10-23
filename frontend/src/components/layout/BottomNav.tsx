import Link from "next/link";
import { Ellipsis } from "lucide-react";
import { Sheet, SheetContent, SheetTitle, SheetTrigger } from "@/components/ui/sheet";
import { BADGE_TEXT, type NavLink } from "@/config/nav";
import { cn } from "@/lib/utils";
import { TabBar, TabBarItem } from "./TabBar";

type Props = { items: NavLink[]; moreItems: NavLink[] };

/** Phone navigation: a few main items plus a "More" sheet with the rest. */
export function BottomNav({ items, moreItems }: Props) {
  return (
    <TabBar label="Main">
      {items.map((item) => (
        <TabBarItem
          key={item.href}
          href={item.onSelect ? undefined : item.href}
          onClick={item.onSelect ? (e) => item.onSelect!(e.currentTarget) : undefined}
          aria-haspopup={item.onSelect ? "dialog" : undefined}
          label={item.label}
          icon={item.icon}
          active={item.active}
          count={item.count}
        />
      ))}
      {moreItems.length > 0 && (
        <Sheet>
          <SheetTrigger render={<TabBarItem label="More" icon={Ellipsis} active={moreItems.some((i) => i.active)}
                                            count={moreItems.reduce((total, item) => total + item.count, 0)} />} />
          <SheetContent side="bottom" className="rounded-t-lg pb-8">
            <SheetTitle className="px-5 pt-5">More</SheetTitle>
            <div className="grid gap-0.5 px-3">
              {moreItems.map((item) => (
                <Link
                  key={item.href}
                  href={item.href}
                  aria-current={item.active ? "page" : undefined}
                  className={cn(
                    "flex h-11 items-center gap-3 rounded-md px-3 text-sm font-medium text-text-subtle hover:bg-surface-hover hover:text-text",
                    item.active && "bg-primary-subtle text-primary-subtle-text hover:bg-primary-subtle"
                  )}
                >
                  <item.icon size={18} strokeWidth={1.75} />
                  {item.label}
                  {item.count > 0 && (
                    <span className="ml-auto text-xs text-danger">
                      {item.count} {BADGE_TEXT[item.badge!]}
                    </span>
                  )}
                </Link>
              ))}
            </div>
          </SheetContent>
        </Sheet>
      )}
    </TabBar>
  );
}
