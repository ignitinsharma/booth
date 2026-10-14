"use client";
import Link from "next/link";
import { CloudOff, Search, UserPlus, UserX } from "lucide-react";
import { PageHeader } from "@/components/layout/PageHeader";
import { EmptyState } from "@/components/shared/EmptyState";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { PillTabs } from "@/components/ui/pill-tabs";
import { Skeleton } from "@/components/ui/skeleton";
import { usePeopleList } from "../hooks/usePeopleList";
import { PEOPLE_COLUMNS, PersonRow } from "./PersonRow";

export function PeopleListScreen() {
  const list = usePeopleList();

  return (
    <div className="flex flex-col gap-6">
      <PageHeader
        eyebrow={list.subtitle || " "}
        title="People"
        actions={
          list.canAssign && (
            <Button nativeButton={false} render={<Link href="/assign" />}>
              <UserPlus /> Assign to booths
            </Button>
          )
        }
      />

      <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
        <PillTabs label="Filter people" items={list.filters} value={list.filter} onChange={list.setFilter} />
        <div className="relative lg:w-80">
          <Search size={18} strokeWidth={1.75} className="pointer-events-none absolute top-1/2 left-4 -translate-y-1/2 text-ink-subtle" />
          <Input
            type="search"
            value={list.query}
            onChange={(e) => list.setQuery(e.target.value)}
            placeholder="Name or phone"
            aria-label="Search people"
            className="bg-surface/70 pl-11"
          />
        </div>
      </div>

      {list.error ? (
        <EmptyState
          icon={CloudOff}
          title="Couldn't load people"
          message={list.error}
          action={<Button variant="outline" onClick={list.retry}>Try again</Button>}
        />
      ) : list.isLoading ? (
        <Card aria-busy aria-label="Loading people" className="gap-2 px-5">
          {Array.from({ length: 6 }, (_, i) => <Skeleton key={i} className="h-10 rounded-item" />)}
        </Card>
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
            <div className={`hidden px-3 pb-2 text-xs font-medium text-ink-subtle ${PEOPLE_COLUMNS}`} aria-hidden>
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

      <p className="text-xs text-ink-subtle">One person can cover any number of booths. Adding a booth immediately adds it to their phone.</p>
    </div>
  );
}
