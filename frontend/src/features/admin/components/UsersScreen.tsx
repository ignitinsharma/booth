"use client";
import { CloudOff, ShieldAlert, ShieldCheck, UserCog, UserPlus, UserRound, UsersRound } from "lucide-react";
import { PageHeader } from "@/components/layout/PageHeader";
import { ConfirmDialog } from "@/components/shared/ConfirmDialog";
import { EmptyState } from "@/components/shared/EmptyState";
import { StatTileSkeleton } from "@/components/shared/LoadingSkeletons";
import { StatTile } from "@/components/shared/StatTile";
import { TempPasswordDialog } from "@/components/shared/TempPasswordDialog";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { PageTabs } from "@/components/ui/page-tabs";
import { SearchInput } from "@/components/ui/search-input";
import { Skeleton } from "@/components/ui/skeleton";
import { useUsers } from "../hooks/useUsers";
import { ACCOUNT_COLUMNS, AccountRow } from "./AccountRow";
import { ConstituenciesDialog } from "./ConstituenciesDialog";
import { CreateUserDialog } from "./CreateUserDialog";

const ROLE_ICON = { admin: ShieldCheck, leader: UserCog, field: UserRound };

export function UsersScreen() {
  const u = useUsers();
  const c = u.confirm;

  if (u.isForbidden) {
    return (
      <div className="flex flex-col gap-6">
        <PageHeader eyebrow="Three role levels" title="People" />
        <EmptyState icon={ShieldAlert} title="Admins only" message="Ask an admin if someone needs an account or a new role." />
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-6">
      <PageHeader
        eyebrow="Three role levels"
        title="People"
        actions={
          <Button onClick={u.openCreate} disabled={u.isLoading || !!u.error}>
            <UserPlus /> Create account
          </Button>
        }
      />

      {u.error ? (
        <EmptyState icon={CloudOff} title="Couldn't load accounts" message={u.error} action={<Button variant="outline" onClick={u.retry}>Try again</Button>} />
      ) : (
        <>
          {u.isLoading && <p role="status" className="sr-only">Loading accounts</p>}
          <div aria-busy={u.isLoading} aria-label={u.isLoading ? "Loading account totals" : undefined} className="grid grid-cols-1 gap-4 sm:grid-cols-3">
            {u.isLoading
              ? [0, 1, 2].map((i) => <StatTileSkeleton key={i} />)
              : u.roleTiles.map((t) => <StatTile key={t.role} label={t.label} value={t.value} icon={ROLE_ICON[t.role]} href={t.href} />)}
          </div>

          <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
            <PageTabs className="lg:shrink-0" label="Filter by role" items={u.filters} value={u.filter} onChange={u.setFilter} />
            <SearchInput value={u.query} onChange={u.setQuery} placeholder="Name or phone" expandFrom="lg" />
          </div>

          {u.actionError && !u.editing && <p role="alert" className="text-sm text-danger">{u.actionError}</p>}

          {u.isLoading ? (
            <Card size="sm" aria-busy aria-label="Loading accounts">
              <CardContent aria-hidden="true" className="px-2">
                <div className={`hidden px-3 pb-2 ${ACCOUNT_COLUMNS}`}>
                  {["w-12", "w-10", "w-12", "w-16"].map((width, i) => <Skeleton key={i} className={`h-3 ${width}`} />)}
                </div>
                <div className="flex flex-col">
                  {Array.from({ length: 8 }, (_, i) => (
                    <div key={i} className={`flex items-start gap-3 px-3 py-3 ${ACCOUNT_COLUMNS}`}>
                      <div className="flex min-w-0 flex-1 flex-col gap-2 md:contents">
                        <div className="flex flex-col gap-1.5">
                          <Skeleton className="h-4 w-32 max-w-full" />
                          <Skeleton className="h-3 w-24 max-w-full" />
                        </div>
                        <div className="flex flex-wrap gap-3 md:contents">
                          <Skeleton className="h-4 w-16" />
                          <Skeleton className="h-4 w-28 max-w-full" />
                          <Skeleton className="h-4 w-20" />
                        </div>
                      </div>
                      <Skeleton className="size-8 shrink-0" />
                    </div>
                  ))}
                </div>
              </CardContent>
            </Card>
          ) : u.accounts.length === 0 ? (
            <EmptyState
              icon={UsersRound}
              title="No accounts here"
              message={u.isFiltered ? "Try another role or search." : "Create the first account to get started."}
              action={u.isFiltered && <Button variant="outline" onClick={u.clear}>Clear filters</Button>}
            />
          ) : (
            <Card size="sm">
              <CardContent className="px-2">
                <div className={`hidden px-3 pb-2 text-xs font-medium text-text-subtlest ${ACCOUNT_COLUMNS}`} aria-hidden>
                  <span>Name</span>
                  <span>Role</span>
                  <span>Scope</span>
                  <span>Last active</span>
                  <span />
                </div>
                <ul className="flex flex-col">
                  {u.accounts.map((a) => (
                    <AccountRow
                      key={a.id}
                      name={a.name}
                      phone={a.phone}
                      email={a.email}
                      roleLabel={a.roleLabel}
                      isActive={a.is_active}
                      scope={a.scope}
                      lastSeen={a.last_seen}
                      isMe={a.isMe}
                      canEditConstituencies={a.role === "leader" && !u.isTenant}
                      busy={a.busy}
                      href={a.role === "field" ? `/people/${a.id}` : undefined}
                      onReset={() => u.askReset(a)}
                      onToggle={() => u.askToggle(a)}
                      onEditConstituencies={() => u.startEdit(a)}
                    />
                  ))}
                </ul>
              </CardContent>
            </Card>
          )}
        </>
      )}

      <ConfirmDialog
        open={!!c}
        onOpenChange={(open) => !open && u.closeConfirm()}
        title={c?.kind === "reset" ? `Reset password for ${c.account.name}?` : `${c?.account.is_active ? "Deactivate" : "Reactivate"} ${c?.account.name}?`}
        description={
          c?.kind === "reset"
            ? "Their current password stops working and every device they're signed in on is signed out. You'll see the new temporary password once."
            : c?.account.is_active
              ? "They can't sign in until you reactivate them. Their history stays."
              : "They can sign in again with their current password."
        }
        confirmLabel={c?.kind === "reset" ? "Reset password" : c?.account.is_active ? "Deactivate" : "Reactivate"}
        destructive={c?.kind === "toggle" && c.account.is_active}
        onConfirm={u.runConfirm}
      />

      <ConstituenciesDialog
        name={u.editing?.account.name ?? null}
        constituencies={u.constituencies}
        selected={u.editing?.selected ?? []}
        saving={u.isSavingEdit}
        error={u.editing ? u.actionError : ""}
        onToggle={u.toggleEdit}
        onSave={u.saveEdit}
        onClose={u.closeEdit}
      />

      {u.creating && <CreateUserDialog isTenant={u.isTenant} constituencies={u.constituencies} onCreated={u.onCreated} onClose={u.closeCreate} />}

      <TempPasswordDialog
        personName={u.shown?.name ?? ""}
        password={u.shown?.password ?? null}
        phone={u.shown?.phone}
        copied={u.copied}
        onCopy={u.copyPassword}
        onClose={u.closeShown}
      />
    </div>
  );
}
