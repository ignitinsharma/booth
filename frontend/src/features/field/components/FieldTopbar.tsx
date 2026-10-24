"use client";
import Image from "next/image";
import Link from "next/link";
import { ChevronDown, KeyRound, LogOut, Mail, PanelLeft, UserRound } from "lucide-react";
import { preloadModal } from "@/lib/modal-registry";
import { useModalStore } from "@/lib/modal-store";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import {
  DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuSeparator, DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { IconButton } from "@/components/ui/icon-button";
import { SkeletonCircle } from "@/components/skeleton/SkeletonCircle";

type User = { name: string; initials: string; roleLabel: string; campaign: string };

type Props = {
  /** Undefined while loading: a skeleton is shown. */
  user?: User;
  unreadMessages: boolean;
  /** Opens the messages panel beside the clicked icon. */
  onMessages: (el: HTMLElement) => void;
  onLogout: () => void;
  /** Toggles the sidebar (collapse/expand on desktop, opens the drawer on phones). */
  onToggleNav?: () => void;
};

/** White 56px top bar for the field app (DESIGN.md §7): same frame as the staff one, no Create/search. */
export function FieldTopbar({ user, unreadMessages, onMessages, onLogout, onToggleNav }: Props) {
  const openModal = useModalStore((s) => s.open);
  return (
    <header className="flex h-14 items-center gap-2 border-b border-border bg-surface px-3 md:px-4">
      <IconButton icon={PanelLeft} label="Toggle sidebar" onClick={onToggleNav} />
      <Link href="/user" className="flex shrink-0 items-center gap-2 rounded-md p-1 hover:bg-surface-hover focus-visible:outline-2 focus-visible:outline-focus">
        <Image src="/icon.svg" alt="" width={28} height={28} className="rounded-md" loading="eager" />
        <span className="hidden text-base font-semibold text-text sm:inline">BoothOps</span>
      </Link>

      <div className="ml-auto flex min-w-0 flex-1 items-center justify-end gap-1">
        <IconButton icon={Mail} label="Messages" dot={unreadMessages} aria-haspopup="dialog" onClick={(e) => onMessages(e.currentTarget)} />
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
              <ChevronDown size={16} strokeWidth={1.75} className="hidden text-text-subtle xl:block" />
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end" className="w-56">
              <div className="px-2 py-1.5">
                <p className="text-sm font-medium text-text">{user.name}</p>
                <p className="text-xs text-text-subtlest">{user.roleLabel} · {user.campaign}</p>
              </div>
              <DropdownMenuSeparator />
              <DropdownMenuItem render={<Link href="/user/me" />}>
                <UserRound size={16} strokeWidth={1.75} /> Me
              </DropdownMenuItem>
              <DropdownMenuItem onPointerEnter={() => preloadModal("changePassword")} onFocus={() => preloadModal("changePassword")} onClick={(event) => openModal("changePassword", {}, event.currentTarget)}>
                <KeyRound size={16} strokeWidth={1.75} /> Change password
              </DropdownMenuItem>
              <DropdownMenuItem onClick={onLogout}>
                <LogOut size={16} strokeWidth={1.75} /> Sign out
              </DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
        )}
      </div>
    </header>
  );
}
