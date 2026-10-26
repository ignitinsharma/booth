"use client";
import { useState } from "react";
import Link from "next/link";
import { LogOut, Smartphone } from "lucide-react";
import { AppShell } from "@/components/layout/AppShell";
import { BottomNav } from "@/components/layout/BottomNav";
import { Sidebar } from "@/components/layout/Sidebar";
import { Topbar } from "@/components/layout/Topbar";
import { Sheet, SheetContent, SheetTitle } from "@/components/ui/sheet";
import { EmptyState } from "@/components/shared/EmptyState";
import { Button } from "@/components/ui/button";
import { useShell } from "../hooks/useShell";
import { AssignBoothsDialog } from "@/features/assign/components/AssignBoothsDialog";
import { useMessageAlerts } from "@/features/messages/hooks/useMessageAlerts";

export function StaffShell({ children }: { children: React.ReactNode }) {
  const shell = useShell();
  useMessageAlerts();
  const [navOpen, setNavOpen] = useState(false);
  const closeNav = () => setNavOpen(false);

  // Desktop: collapse/expand the sidebar. Phone: slide the drawer in.
  const toggleNav = () => {
    if (window.matchMedia("(min-width: 48rem)").matches) shell.toggleSidebar();
    else setNavOpen(true);
  };

  // The frame and page always render (pages show their own loading states), so navigation stays instant.
  if (shell.me && !shell.isStaff) {
    return (
      <div className="bg-page bg-grid-pattern flex min-h-dvh items-center justify-center p-4">
        <EmptyState
          className="w-full max-w-md"
          icon={Smartphone}
          title="This area is for leaders"
          message="Your work is in the field app."
          action={
            <div className="flex flex-wrap justify-center gap-2">
              <Button nativeButton={false} render={<Link href="/user" />}>
                <Smartphone /> Open the field app
              </Button>
              <Button variant="outline" onClick={shell.logout}>
                <LogOut /> Sign out
              </Button>
            </div>
          }
        />
      </div>
    );
  }

  return (
    <AppShell
      topbar={
        <Topbar
          user={shell.user}
          unreadMessages={shell.unreadMessages}
          openIssues={shell.openIssues}
          createItems={shell.createItems}
          onLogout={shell.logout}
          onToggleNav={toggleNav}
        />
      }
      sidebar={
        <Sidebar
          campaign={shell.user?.campaign}
          roleLabel={shell.user?.roleLabel}
          items={shell.railItems}
          expanded={shell.sidebarExpanded}
          onToggle={shell.toggleSidebar}
        />
      }
      bottomNav={<BottomNav items={shell.bottomItems} moreItems={shell.bottomMoreItems} />}
      mobileNav={
        <Sheet open={navOpen} onOpenChange={setNavOpen}>
          <SheetContent side="left" className="gap-0 p-0">
            <SheetTitle className="sr-only">Navigation</SheetTitle>
            <Sidebar
              campaign={shell.user?.campaign}
              roleLabel={shell.user?.roleLabel}
              items={shell.railItems}
              expanded
              onNavigate={closeNav}
              className="w-full"
            />
          </SheetContent>
        </Sheet>
      }
    >
      {children}
      {shell.me?.permissions.includes("assign_people") && <AssignBoothsDialog />}
    </AppShell>
  );
}
