import Image from "next/image";
import Link from "next/link";
import { Bell, ChevronDown, KeyRound, LogOut, Mail } from "lucide-react";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import {
  DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuSeparator, DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { IconButton } from "@/components/ui/icon-button";
import { Skeleton } from "@/components/ui/skeleton";

type User = { name: string; initials: string; roleLabel: string; campaign: string };

type Props = {
  /** Undefined while loading: skeletons are shown. */
  user?: User;
  unreadMessages: boolean;
  openIssues: boolean;
  onLogout: () => void;
};

/** Logo, quick links with notification dots, and the user menu (DESIGN.md §7 Topbar). */
export function Topbar({ user, unreadMessages, openIssues, onLogout }: Props) {
  return (
    <header className="flex items-center gap-3 px-4 py-4 md:px-6">
      <Link href="/dashboard" className="flex items-center gap-3 rounded-pill">
        <Image src="/icon.svg" alt="" width={40} height={40} className="rounded-item" loading="eager" />
        <div className="leading-tight">
          <div className="text-sm font-semibold text-ink">BoothOps</div>
          {user ? <div className="text-xs text-ink-muted">{user.campaign}</div> : <Skeleton className="mt-1 h-3 w-32" />}
        </div>
      </Link>

      <div className="ml-auto flex items-center gap-2">
        <IconButton href="/messages" icon={Mail} label="Messages" dot={unreadMessages} className="hidden md:inline-flex" />
        <IconButton href="/issues" icon={Bell} label="Open issues" dot={openIssues} />
        {!user ? (
          <Skeleton className="size-10 rounded-pill" />
        ) : (
          <DropdownMenu>
            <DropdownMenuTrigger
              render={
                <button className="flex items-center gap-2 rounded-pill p-1 pr-2 text-left transition-colors hover:bg-surface-soft focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-dark" />
              }
            >
              <Avatar size="lg">
                <AvatarFallback className="bg-dark text-dark-foreground">{user.initials}</AvatarFallback>
              </Avatar>
              <span className="hidden leading-tight md:block">
                <span className="block text-sm font-semibold text-ink">{user.name}</span>
                <span className="block text-xs text-ink-muted">{user.roleLabel}</span>
              </span>
              <ChevronDown size={18} strokeWidth={1.75} className="hidden text-ink-muted md:block" />
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end" className="w-52">
              <DropdownMenuItem render={<Link href="/account/password" />}>
                <KeyRound size={18} strokeWidth={1.75} /> Change password
              </DropdownMenuItem>
              <DropdownMenuSeparator />
              <DropdownMenuItem onClick={onLogout}>
                <LogOut size={18} strokeWidth={1.75} /> Sign out
              </DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
        )}
      </div>
    </header>
  );
}
