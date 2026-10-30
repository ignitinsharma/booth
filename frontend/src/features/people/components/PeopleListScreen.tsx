"use client";
import { CloudOff, UserPlus, UserX } from "lucide-react";
import { PageHeader } from "@/components/layout/PageHeader";
import { EmptyState } from "@/components/shared/EmptyState";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { PageTabs } from "@/components/ui/page-tabs";
import { SearchInput } from "@/components/ui/search-input";
import { SkeletonCircle } from "@/components/skeleton/SkeletonCircle";
import { SkeletonLine } from "@/components/skeleton/SkeletonLine";
import { SkeletonRegion } from "@/components/skeleton/SkeletonRegion";
import { SkeletonTable } from "@/components/skeleton/SkeletonTable";
import { usePeopleList } from "../hooks/usePeopleList";
import { PEOPLE_COLUMNS, PersonRow } from "./PersonRow";
import { useAssignStore } from "@/features/assign/store";
import { ConfirmDialog } from "@/components/shared/ConfirmDialog";

export function PeopleListScreen() {
  const list = usePeopleList();

  return (
    <div className="flex flex-col gap-6">
      <PageHeader
        eyebrow={`${list.statusLabel} · ${list.subtitle || " "}`}
        title="People"
        actions={
          list.canAssign && (
            <Button onClick={() => useAssignStore.getState().open()}>
              <UserPlus /> Assign to booths
            </Button>
          )
        }
      />

      <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
        <PageTabs className="lg:shrink-0" label="Filter people" items={list.filters} value={list.filter} onChange={list.setFilter} />
        <SearchInput value={list.query} onChange={list.setQuery} placeholder="Name or phone" expandFrom="lg" />
      </div>

      {list.actionError && <p role="alert" className="text-sm text-danger">{list.actionError}</p>}

      {list.error ? (
        <EmptyState
          icon={CloudOff}
          title="Couldn't load people"
          message={list.error}
          action={<Button variant="outline" onClick={list.retry}>Try again</Button>}
        />
      ) : list.isLoading ? (
        <SkeletonRegion label="Loading people">
          <SkeletonTable
            columns={PEOPLE_COLUMNS}
            rows={6}
            stats={4}
            header={
              <div className={`hidden px-3 pb-2 ${PEOPLE_COLUMNS}`}>
                <div className="pl-9"><SkeletonLine className="h-3 w-12" /></div>
                <SkeletonLine className="h-3 w-12" />
                <SkeletonLine className="h-3 w-10" />
                <SkeletonLine className="h-3 w-16" />
                <SkeletonLine className="h-3 w-12" />
                <span />
              </div>
            }
            first={
              <div className="flex min-w-0 items-center gap-3">
                <SkeletonCircle className="size-8" />
                <SkeletonLine className="h-4 w-32 max-w-full" />
              </div>
            }
          />
        </SkeletonRegion>
      ) : list.people.length === 0 ? (
        <EmptyState
          icon={UserX}
          title="No one matches"
          message="Try another filter or search."
          action={list.isFiltered && <Button variant="outline" onClick={list.clear}>Clear filters</Button>}
        />
      ) : (
        <Card size="sm">
          <CardContent className="px-2">
            <div className={`hidden px-3 pb-2 text-xs font-medium text-text-subtlest ${PEOPLE_COLUMNS}`} aria-hidden>
              <span className="pl-9">Person</span>
              <span>Phone</span>
              <span>Booths</span>
              <span>Tasks done</span>
              <span>Last seen</span>
              <span />
            </div>
            <ul className="flex flex-col">
              {list.people.map((p) => (
                <PersonRow
                  key={p.id}
                  id={p.id}
                  name={p.name}
                  initials={p.initials}
                  phone={p.phone}
                  isActive={p.is_active}
                  canToggle={p.can_toggle_active}
                  onToggle={() => list.askToggle(p.id)}
                  booths={p.booths}
                  tasksDone={p.tasks_done}
                  tasksTotal={p.tasks_total}
                  taskPercent={p.taskPercent}
                  lastSeen={p.lastSeenText}
                />
              ))}
            </ul>
          </CardContent>
        </Card>
      )}

      <p className="text-xs text-text-subtlest">One person can cover any number of booths. Adding a booth immediately adds it to their phone.</p>
      <ConfirmDialog open={!!list.confirm} onOpenChange={(open) => !open && list.closeConfirm()}
        title={`${list.confirm?.is_active ? "Deactivate" : "Reactivate"} ${list.confirm?.name ?? "person"}?`}
        description={list.confirm?.is_active
          ? "They will be signed out immediately and will not be able to log in until you reactivate the account."
          : "They can sign in again with their current password."}
        confirmLabel={list.confirm?.is_active ? "Deactivate" : "Reactivate"}
        destructive={!!list.confirm?.is_active} onConfirm={list.toggleActive} />
    </div>
  );
}
