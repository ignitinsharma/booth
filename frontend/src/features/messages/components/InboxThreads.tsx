"use client";

import { useState } from "react";
import { ChevronDown, MessageSquare, Plus } from "lucide-react";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { EmptyCard } from "@/components/shared/EmptyCard";
import { SkeletonList } from "@/components/skeleton/SkeletonList";
import { SkeletonRegion } from "@/components/skeleton/SkeletonRegion";
import { cn } from "@/lib/utils";
import { initials } from "../chat-format";
import type { InboxBooth, InboxGroup, InboxPerson } from "../types";

type Props = {
  groups: InboxGroup[];
  people: InboxPerson[];
  booths: InboxBooth[];
  loading: boolean;
  error: string;
  opening: boolean;
  canStart: boolean;
  onRetry: () => void;
  onOpen: (id: number) => void;
  onOpenPerson: (id: number) => void;
  onOpenBooth: (id: number) => void;
  onNewGroup: (trigger: HTMLElement) => void;
};

export function InboxThreads(p: Props) {
  const [query, setQuery] = useState("");
  const [moreBooths, setMoreBooths] = useState(false);
  const needle = query.toLocaleLowerCase().replace(/\s+/g, "");
  const groups = p.groups.filter((t) => `${t.name ?? t.title} ${t.subtitle}`.toLocaleLowerCase().replace(/\s+/g, "").includes(needle));
  const people = p.people.filter((person) => `${person.name} ${person.phone ?? ""} ${person.role} ${person.booths.join(" ")}`.toLocaleLowerCase().replace(/\s+/g, "").includes(needle));
  const booths = p.booths.filter((booth) => `Booth ${booth.number} ${booth.village}`.toLocaleLowerCase().replace(/\s+/g, "").includes(needle));
  const row = (key: string, title: string, preview: string, selected: boolean, onClick: () => void,
               time?: string, unread = 0, meta?: string) => (
    <li key={key}>
      <button type="button" onClick={onClick} disabled={p.opening} aria-current={selected ? "true" : undefined}
        className={cn("flex w-full items-start gap-3 rounded-lg px-3 py-3 text-left transition-colors hover:bg-surface-hover focus-visible:outline-2 focus-visible:outline-focus disabled:opacity-50",
          selected && "bg-primary-subtle")}>
        <Avatar size="lg"><AvatarFallback className="bg-neutral-subtle text-text">{initials(title)}</AvatarFallback></Avatar>
        <span className="min-w-0 flex-1">
          <span className="flex items-baseline justify-between gap-2">
            <span className={cn("truncate text-sm text-text", unread ? "font-semibold" : "font-medium")}>{title}</span>
            {time && <span className="shrink-0 text-xs text-text-subtlest">{time}</span>}
          </span>
          <span className="mt-1 flex items-center justify-between gap-2">
            <span className="min-w-0 truncate text-xs text-text-subtle">{preview}</span>
            {unread > 0 && <span className="rounded-full bg-primary px-2 py-0.5 text-xs font-medium tabular-nums text-text-inverse">{unread}</span>}
          </span>
          {meta && <span className="mt-1 block truncate text-xs text-text-subtlest">{meta}</span>}
        </span>
      </button>
    </li>
  );

  return (
    <div className="flex h-full min-h-0 flex-col bg-surface">
      <div className="flex shrink-0 flex-col gap-3 border-b border-border p-4">
        {p.canStart && <Button type="button" size="sm" onClick={(event) => p.onNewGroup(event.currentTarget)}><Plus size={16} /> New group</Button>}
        <Input aria-label="Search people, groups or booths" value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Search people, groups or booths" />
      </div>
      <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain p-2">
        {p.loading ? (
          <SkeletonRegion label="Loading conversations"><SkeletonList count={6} /></SkeletonRegion>
        ) : p.error ? (
          <div className="flex flex-col items-start gap-2 p-4 text-sm">
            <p className="text-text">Couldn&apos;t load conversations</p>
            <Button type="button" variant="link" size="sm" onClick={p.onRetry}>Try again</Button>
          </div>
        ) : p.groups.length === 0 && p.people.length === 0 && p.booths.length === 0 ? (
          <EmptyCard icon={MessageSquare}>No conversations yet.</EmptyCard>
        ) : groups.length === 0 && people.length === 0 && booths.length === 0 ? (
          <p className="flex h-full items-center justify-center px-4 text-center text-sm text-text-subtle">No conversations match your search.</p>
        ) : (
          <>
            <section aria-label="Groups">
              <h2 className="px-3 pt-3 pb-1 text-xs font-medium uppercase tracking-wider text-text-subtlest">Groups</h2>
              {groups.length ? <ul className="flex flex-col">{groups.map((t) => row(`group-${t.id}`, t.name ?? t.title,
                t.last ?? (t.kind === "booth" ? t.subtitle : "No messages yet"), t.selected, () => p.onOpen(t.id),
                t.last_at ? t.when : undefined, t.unread, `${t.member_count} members`))}</ul>
                : <p className="px-3 py-3 text-xs text-text-subtle">No groups yet.</p>}
            </section>
            <section aria-label="People">
              <h2 className="px-3 pt-4 pb-1 text-xs font-medium uppercase tracking-wider text-text-subtlest">People</h2>
              {people.length ? <ul className="flex flex-col">{people.map((person) => row(`person-${person.id}`, person.name,
                person.thread?.last ?? "Say hello", person.selected, () => p.onOpenPerson(person.id),
                person.thread?.last_at ? person.thread.when : undefined, person.thread?.unread ?? 0, person.role))}</ul>
                : <p className="px-3 py-3 text-xs text-text-subtle">No people yet.</p>}
            </section>
            {p.booths.length > 0 && <section aria-label="More booths">
              <Button type="button" variant="ghost" size="sm" aria-expanded={moreBooths || !!needle}
                onClick={() => setMoreBooths((value) => !value)} className="mt-3 w-full justify-between text-text-subtle">
                More booths <ChevronDown size={16} className={cn("transition-transform", (moreBooths || !!needle) && "rotate-180")} />
              </Button>
              {(moreBooths || !!needle) && (booths.length ? <ul className="flex flex-col">{booths.map((booth) => row(`booth-${booth.id}`,
                `Booth ${booth.number} team`, booth.village, booth.selected, () => p.onOpenBooth(booth.id)))}</ul>
                : <p className="px-3 py-3 text-xs text-text-subtle">No booths match your search.</p>)}
            </section>}
          </>
        )}
      </div>
    </div>
  );
}
