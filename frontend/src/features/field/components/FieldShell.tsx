"use client";
import { useState } from "react";
import { WifiOff } from "lucide-react";
import { AppShell } from "@/components/layout/AppShell";
import { BottomNav } from "@/components/layout/BottomNav";
import { Sidebar } from "@/components/layout/Sidebar";
import { Sheet, SheetContent, SheetTitle } from "@/components/ui/sheet";
import { useFieldShell } from "../hooks/useFieldShell";
import { useAutoFlush } from "../offline/useOfflineQueue";
import { useServiceWorker } from "../offline/useServiceWorker";
import { FieldTopbar } from "./FieldTopbar";
import { MessagesPanel } from "./MessagesPanel";

/** The field app frame (DESIGN.md §7): labeled sidebar on desktop, four tabs + "More" on phones. */
export function FieldShell({ children }: { children: React.ReactNode }) {
  const [messagesAnchor, setMessagesAnchor] = useState<HTMLElement | null>(null);
  // clicking the open trigger again closes the panel; every other click just re-anchors it
  const onMessages = (el: HTMLElement) => setMessagesAnchor((current) => (current === el ? null : el));
  const s = useFieldShell(onMessages);
  const [navOpen, setNavOpen] = useState(false);
  const closeNav = () => setNavOpen(false);
  useServiceWorker();
  const q = useAutoFlush(); // sends anything saved offline as soon as there is signal

  // Desktop: collapse/expand the sidebar. Phone: slide the drawer in.
  const toggleNav = () => {
    if (window.matchMedia("(min-width: 48rem)").matches) s.toggleSidebar();
    else setNavOpen(true);
  };

  const banner = !q.isOnline ? (
    <p role="status" className="sticky top-14 z-30 flex items-center gap-2 border-b border-warning bg-warning-subtle px-4 py-2 text-xs font-medium text-warning-subtle-text">
      <WifiOff size={14} strokeWidth={2} className="shrink-0" /> No signal. Forms are saved on your phone and sent later.
    </p>
  ) : q.items.length > 0 ? (
    <p role="status" className="sticky top-14 z-30 border-b border-border bg-info-subtle px-4 py-2 text-xs font-medium text-info-subtle-text">
      {q.sending ? "Sending what you saved offline…" : `${q.items.length} saved ${q.items.length === 1 ? "item" : "items"} waiting to send`}
    </p>
  ) : null;

  return (
    <>
      <AppShell
        topbar={<FieldTopbar user={s.user} covers={s.covers} ready={s.ready} unreadMessages={s.unreadMessages} onMessages={setMessagesAnchor} onLogout={s.logout} onToggleNav={toggleNav} />}
        sidebar={<Sidebar campaign={s.user?.campaign} items={s.railItems} adminItems={[]} expanded={s.sidebarExpanded} onToggle={s.toggleSidebar} />}
        bottomNav={<BottomNav items={s.bottomItems} moreItems={s.bottomMoreItems} />}
        mobileNav={
          <Sheet open={navOpen} onOpenChange={setNavOpen}>
            <SheetContent side="left" className="gap-0 p-0">
              <SheetTitle className="sr-only">Navigation</SheetTitle>
              {/* no panel triggers in the drawer: the bottom bar's Messages tab is one tap away and stays put */}
              <Sidebar campaign={s.user?.campaign} items={s.railItems.filter((item) => !item.onSelect)} adminItems={[]} expanded onNavigate={closeNav} className="w-full" />
            </SheetContent>
          </Sheet>
        }
        banner={banner}
      >
        {/* Always render the page: pages show their own skeletons, and a client gate returning null
            makes Next drop the segment from prerendering (instant-navigation validation). */}
        {children}
      </AppShell>
      <MessagesPanel
        anchor={messagesAnchor}
        open={!!messagesAnchor}
        onOpenChange={(open, details) => {
          if (open) return;
          // base-ui closes on any outside press; a press on a trigger is handled by its own click (toggle)
          if ((details?.event.target as Element | null)?.closest?.('[aria-haspopup="dialog"]')) return;
          setMessagesAnchor(null);
        }}
        unread={s.unreadCount}
      />
    </>
  );
}
