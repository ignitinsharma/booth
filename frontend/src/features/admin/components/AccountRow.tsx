import Link from "next/link";
import { Ellipsis, KeyRound, MapPinned, UserCheck, UserX } from "lucide-react";
import { Button } from "@/components/ui/button";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { cn } from "@/lib/utils";
import { Lozenge } from "@/components/ui/lozenge";

/** Shared column layout for the header and rows (md and up). */
export const ACCOUNT_COLUMNS =
  "md:grid md:grid-cols-[minmax(0,1.8fr)_minmax(0,0.9fr)_minmax(0,1.8fr)_minmax(0,0.9fr)_2.5rem] md:items-center md:gap-4";

type Props = {
  name: string;
  phone: string | null;
  email: string | null;
  roleLabel: string;
  isActive: boolean;
  scope: string;
  lastSeen: string;
  isMe: boolean;
  canEditConstituencies: boolean;
  busy: boolean;
  /** Field people open their detail page; staff accounts have none. */
  href?: string;
  onReset: () => void;
  onToggle: () => void;
  onEditConstituencies: () => void;
};

export function AccountRow(p: Props) {
  return (
    <li className={cn("flex items-start gap-3 rounded-md px-3 py-3 transition-colors hover:bg-surface-hover", ACCOUNT_COLUMNS, (p.busy || !p.isActive) && "opacity-60")}>
      <span className="flex min-w-0 flex-1 flex-col gap-1 md:contents">
        <span className="flex min-w-0 flex-col">
          <span className="flex items-center gap-2">
            {p.href ? (
              <Link href={p.href} className="truncate text-sm font-semibold text-text hover:underline">
                {p.name}
              </Link>
            ) : (
              <span className="truncate text-sm font-semibold text-text">{p.name}</span>
            )}
            {p.isMe && <span className="shrink-0 text-xs text-text-subtlest">(you)</span>}
            {!p.isActive && <Lozenge>Deactivated</Lozenge>}
          </span>
          <span className="truncate text-xs tabular-nums text-text-subtle">{p.phone ?? p.email ?? "—"}</span>
        </span>
        <span className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-text-subtle md:contents">
          <span className="md:text-sm md:text-text">{p.roleLabel}</span>
          <span className="min-w-0 md:truncate md:text-sm">{p.scope}</span>
          <span className="text-text-subtlest">{p.lastSeen === "never" ? "Never signed in" : p.lastSeen}</span>
        </span>
      </span>
      <DropdownMenu>
        <DropdownMenuTrigger render={<Button variant="ghost" size="icon-sm" aria-label={`Actions for ${p.name}`} disabled={p.busy} />}>
          <Ellipsis />
        </DropdownMenuTrigger>
        <DropdownMenuContent align="end" className="w-56">
          {p.canEditConstituencies && (
            <DropdownMenuItem onClick={p.onEditConstituencies}>
              <MapPinned /> Edit constituencies
            </DropdownMenuItem>
          )}
          <DropdownMenuItem onClick={p.onReset}>
            <KeyRound /> Reset password
          </DropdownMenuItem>
          {!p.isMe && (
            <DropdownMenuItem variant={p.isActive ? "destructive" : "default"} onClick={p.onToggle}>
              {p.isActive ? <UserX /> : <UserCheck />} {p.isActive ? "Deactivate" : "Reactivate"}
            </DropdownMenuItem>
          )}
        </DropdownMenuContent>
      </DropdownMenu>
    </li>
  );
}
