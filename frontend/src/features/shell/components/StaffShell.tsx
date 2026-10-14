"use client";
import { LogOut, Smartphone } from "lucide-react";
import { AppShell } from "@/components/layout/AppShell";
import { BottomNav } from "@/components/layout/BottomNav";
import { SidebarRail } from "@/components/layout/SidebarRail";
import { Topbar } from "@/components/layout/Topbar";
import { EmptyState } from "@/components/shared/EmptyState";
import { Button } from "@/components/ui/button";
import { useShell } from "../hooks/useShell";

export function StaffShell({ children }: { children: React.ReactNode }) {
  const shell = useShell();

  // The frame and page always render (pages show their own loading states), so navigation stays instant.
  if (shell.me && !shell.isStaff) {
    return (
      <div className="app-backdrop flex min-h-dvh items-center justify-center p-4">
        <EmptyState
          className="w-full max-w-md"
          icon={Smartphone}
          title="This area is for leaders"
          message="The new field app is still being built. Keep using the current field app on your phone."
          action={
            <Button variant="outline" onClick={shell.logout}>
              <LogOut /> Sign out
            </Button>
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
          onLogout={shell.logout}
        />
      }
      rail={
        <SidebarRail
          items={shell.railItems}
          adminItems={shell.railAdminItems}
          expanded={shell.sidebarExpanded}
          onToggle={shell.toggleSidebar}
        />
      }
      bottomNav={<BottomNav items={shell.bottomItems} moreItems={shell.bottomMoreItems} />}
    >
      {children}
    </AppShell>
  );
}
