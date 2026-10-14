import Link from "next/link";
import { Ellipsis } from "lucide-react";
import { IconButton } from "@/components/ui/icon-button";
import { Sheet, SheetContent, SheetTitle, SheetTrigger } from "@/components/ui/sheet";
import { BADGE_TEXT, type NavLink } from "@/config/nav";
import { cn } from "@/lib/utils";

type Props = { items: NavLink[]; moreItems: NavLink[] };

/** Phone navigation: a few main items plus a "More" sheet with the rest. */
export function BottomNav({ items, moreItems }: Props) {
  return (
    <nav aria-label="Main" className="fixed inset-x-0 bottom-0 z-40 flex justify-around border-t border-border bg-surface/90 px-4 py-2 backdrop-blur-xl">
      {items.map((item) => (
        <IconButton
          key={item.href}
          href={item.href}
          icon={item.icon}
          label={item.label}
          variant={item.active ? "dark" : "ghost"}
          dot={item.count > 0}
          aria-current={item.active ? "page" : undefined}
        />
      ))}
      {moreItems.length > 0 && (
        <Sheet>
          <SheetTrigger
            render={
              <IconButton icon={Ellipsis} label="More" variant={moreItems.some((i) => i.active) ? "dark" : "ghost"} />
            }
          />
          <SheetContent side="bottom" className="rounded-t-card pb-8">
            <SheetTitle className="px-5 pt-5">More</SheetTitle>
            <div className="grid gap-1 px-3">
              {moreItems.map((item) => (
                <Link
                  key={item.href}
                  href={item.href}
                  aria-current={item.active ? "page" : undefined}
                  className={cn(
                    "flex items-center gap-3 rounded-item px-3 py-3 text-sm font-medium text-ink hover:bg-surface-soft",
                    item.active && "bg-dark text-dark-foreground hover:bg-dark"
                  )}
                >
                  <item.icon size={20} strokeWidth={1.75} />
                  {item.label}
                  {item.count > 0 && (
                    <span className="ml-auto text-xs text-data-red">
                      {item.count} {BADGE_TEXT[item.badge!]}
                    </span>
                  )}
                </Link>
              ))}
            </div>
          </SheetContent>
        </Sheet>
      )}
    </nav>
  );
}
