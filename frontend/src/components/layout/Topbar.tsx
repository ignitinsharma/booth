"use client";
import Image from "next/image";
import Link from "next/link";
import { Bell, ChevronDown, KeyRound, LogOut, Mail, PanelLeft, Plus, Search, UserRound, type LucideIcon } from "lucide-react";
import { useRef, useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { preloadModal } from "@/lib/modal-registry";
import { useModalStore } from "@/lib/modal-store";
import { useAssignStore } from "@/features/assign/store";
import { taskOptionsQuery } from "@/features/tasks/task-options";
import { issueOptionsQuery } from "@/features/issues/issue-options";
import { announcementBoothsQuery } from "@/features/announcements/announcement-options";
import { SearchAutocomplete } from "@/features/search/components/SearchAutocomplete";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuSeparator, DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { IconButton } from "@/components/ui/icon-button";
import { Sheet, SheetContent, SheetTitle } from "@/components/ui/sheet";
import { SkeletonCircle } from "@/components/skeleton/SkeletonCircle";

type User = { name: string; initials: string; roleLabel: string; campaign: string };

type Props = {
  /** Undefined while loading: skeletons are shown. */
  user?: User;
  unreadMessages: boolean;
  openIssues: boolean;
  /** "Create" menu entries the user is allowed to use. */
  createItems: ({ label: string; icon: LucideIcon } & ({ modal: "createTask" | "createIssue" | "newAnnouncement"; action?: never; href?: never }
    | { action: "assign"; modal?: never; href?: never } | { href: "/messages"; modal?: never; action?: never }))[];
  onLogout: () => void;
  /** Toggles the sidebar (collapse/expand on desktop, opens the drawer on phones). */
  onToggleNav?: () => void;
};

/** White 56px Jira-style top bar (DESIGN.md §7): logo, Create, search, notifications, user menu. */
export function Topbar({ user, unreadMessages, openIssues, createItems, onLogout, onToggleNav }: Props) {
  const [searchOpen, setSearchOpen] = useState(false);
  const createTrigger = useRef<HTMLButtonElement>(null);
  const queryClient = useQueryClient();
  const openModal = useModalStore((s) => s.open);
  const warmTask = () => {
    preloadModal("createTask");
    void queryClient.prefetchQuery(taskOptionsQuery());
  };
  const warmIssue = () => {
    preloadModal("createIssue");
    void queryClient.prefetchQuery(issueOptionsQuery());
  };
  const warmAnnouncement = () => {
    preloadModal("newAnnouncement");
    void queryClient.prefetchQuery(announcementBoothsQuery());
  };
  return (
    <>
      <header className="grid h-14 grid-cols-[auto_minmax(0,1fr)_auto] items-center gap-2 border-b border-border bg-surface px-3 md:gap-3 md:px-4">
        <div className="flex min-w-0 items-center gap-2 md:gap-3">
          <IconButton icon={PanelLeft} label="Toggle sidebar" onClick={onToggleNav} />
          <Link href="/dashboard" className="flex shrink-0 items-center gap-2 rounded-md p-1 hover:bg-surface-hover focus-visible:outline-2 focus-visible:outline-focus">
            <Image src="/icon.svg" alt="" width={28} height={28} className="rounded-md" loading="eager" />
            <span className="text-base font-semibold text-text">BoothOps</span>
          </Link>

          {createItems.length > 0 && (
            <DropdownMenu>
              <DropdownMenuTrigger render={<Button ref={createTrigger} size="default" className="h-10" />}>
                <Plus /> <span className="hidden sm:inline">Create</span> <ChevronDown className="hidden sm:block" />
              </DropdownMenuTrigger>
              <DropdownMenuContent align="start" className="w-52">
                {createItems.map((c) => (
                  c.modal ? (
                    <DropdownMenuItem key={c.modal} onPointerEnter={c.modal === "createTask" ? warmTask : c.modal === "createIssue" ? warmIssue : warmAnnouncement} onFocus={c.modal === "createTask" ? warmTask : c.modal === "createIssue" ? warmIssue : warmAnnouncement} onClick={() => openModal(c.modal, {}, createTrigger.current)}>
                      <c.icon size={16} strokeWidth={1.75} /> {c.label}
                    </DropdownMenuItem>
                  ) : c.href ? (
                    <DropdownMenuItem key={c.href} render={<Link href={c.href} />}>
                      <c.icon size={16} strokeWidth={1.75} /> {c.label}
                    </DropdownMenuItem>
                  ) : (
                    <DropdownMenuItem key={c.action} onClick={() => useAssignStore.getState().open()}>
                      <c.icon size={16} strokeWidth={1.75} /> {c.label}
                    </DropdownMenuItem>
                  )
                ))}
              </DropdownMenuContent>
            </DropdownMenu>
          )}
        </div>

        <div className="hidden min-w-0 justify-center md:flex">
          <SearchAutocomplete className="w-[var(--search-w)] [--search-w:20rem] max-w-[min(48rem,100%)] transition-[width] duration-500 ease-in-out focus-within:w-full has-[input:not(:placeholder-shown)]:w-full motion-reduce:transition-none lg:[--search-w:24rem] xl:[--search-w:26rem]" />
        </div>

        <div className="flex items-center justify-end gap-1">
          <IconButton icon={Search} label="Search" onClick={() => setSearchOpen(true)} className="md:hidden" />
          <IconButton href="/messages" icon={Mail} label="Messages" dot={unreadMessages} className="hidden md:inline-flex" />
          <IconButton href="/issues" icon={Bell} label="Open issues" dot={openIssues} />
          {!user ? (
            <SkeletonCircle className="size-8" />
          ) : (
            <DropdownMenu>
              <DropdownMenuTrigger
                render={
                  <button className="flex items-center gap-2 rounded-md p-1 text-left transition-colors hover:bg-surface-hover focus-visible:outline-2 focus-visible:outline-focus" />
                }
              >
                <Avatar size="sm">
                  <AvatarFallback className="bg-primary text-xs font-semibold text-text-inverse">{user.initials}</AvatarFallback>
                </Avatar>
                <span className="hidden leading-tight xl:block">
                  <span className="block text-sm font-medium whitespace-nowrap text-text">{user.name}</span>
                  <span className="block text-xs text-text-subtlest">{user.roleLabel}</span>
                </span>
                <ChevronDown size={16} strokeWidth={1.75} className="hidden text-text-subtle xl:block" />
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end" className="w-56">
                <div className="px-2 py-1.5">
                  <p className="text-sm font-medium text-text">{user.name}</p>
                  <p className="text-xs text-text-subtlest">{user.roleLabel} · {user.campaign}</p>
                </div>
                <DropdownMenuSeparator />
                <DropdownMenuItem render={<Link href="/account" />}>
                  <UserRound size={16} strokeWidth={1.75} /> My account
                </DropdownMenuItem>
                <DropdownMenuItem onPointerEnter={() => preloadModal("changePassword")} onFocus={() => preloadModal("changePassword")} onClick={(event) => openModal("changePassword", {}, event.currentTarget)}>
                  <KeyRound size={16} strokeWidth={1.75} /> Change password
                </DropdownMenuItem>
                <DropdownMenuItem variant="destructive" onClick={onLogout}>
                  <LogOut size={16} strokeWidth={1.75} /> Sign out
                </DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>
          )}
        </div>
      </header>

      <Sheet open={searchOpen} onOpenChange={setSearchOpen}>
        <SheetContent side="top" className="gap-0 p-3">
          <SheetTitle className="sr-only">Search</SheetTitle>
          <SearchAutocomplete autoFocus onNavigate={() => setSearchOpen(false)} />
        </SheetContent>
      </Sheet>
    </>
  );
}
