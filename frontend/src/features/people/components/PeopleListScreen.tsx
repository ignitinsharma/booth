"use client";
import { CloudOff, UserPlus, UserX } from "lucide-react";
import { PageHeader } from "@/components/layout/PageHeader";
import { EmptyState } from "@/components/shared/EmptyState";
import { Button } from "@/components/ui/button";
import { ButtonLink } from "@/components/ui/button-link";
import { Card, CardContent } from "@/components/ui/card";
import { PageTabs } from "@/components/ui/page-tabs";
import { SearchInput } from "@/components/ui/search-input";
import { Skeleton } from "@/components/ui/skeleton";
import { usePeopleList } from "../hooks/usePeopleList";
import { PEOPLE_COLUMNS, PersonRow } from "./PersonRow";

export function PeopleListScreen() {
  const list = usePeopleList();

  return (
    <div className="flex flex-col gap-6">
      <PageHeader
        description={list.subtitle || " "}
        title="People"
        actions={
          list.canAssign && (
              <ButtonLink href="/assign">
              <UserPlus /> Assign to booths
            </ButtonLink>
          )
        }
      />

      <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
        <PageTabs className="lg:shrink-0" label="Filter people" items={list.filters} value={list.filter} onChange={list.setFilter} />
        <SearchInput value={list.query} onChange={list.setQuery} placeholder="Name or phone" expandFrom="lg" />
      </div>

      {list.error ? (
        <EmptyState
          icon={CloudOff}
          title="Couldn't load people"
          description={list.error}
          action={<Button variant="outline" onClick={list.retry}>Try again</Button>}
        />
      ) : list.isLoading ? (
        <Card aria-busy aria-label="Loading people" className="gap-2 px-5">
          {Array.from({ length: 6 }, (_, i) => <Skeleton key={i} className="h-10 rounded-md" />)}
        </Card>
      ) : list.people.length === 0 ? (
        <EmptyState
          icon={UserX}
          title="No one matches"
          description="Try another filter or search."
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
    </div>
  );
}
