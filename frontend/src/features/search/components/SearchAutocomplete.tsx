"use client";
import { Autocomplete } from "@base-ui/react/autocomplete";
import { Search, SearchX, WifiOff, X } from "lucide-react";
import { useRouter } from "next/navigation";
import { useMemo, useState } from "react";
import { Lozenge } from "@/components/ui/lozenge";
import { Skeleton } from "@/components/ui/skeleton";
import { cn } from "@/lib/utils";
import { normalizeQuery } from "../api";
import { useSearchSuggestions } from "../hooks/useSearchSuggestions";
import { hasResults, resultGroups, type ResultGroup, type ResultRow } from "../lib/results";
import { useStaffTaskModal } from "@/features/tasks/hooks/useStaffTaskModal";

type Props = {
  className?: string;
  autoFocus?: boolean;
  /** Called after a result is opened, e.g. to close the phone sheet. */
  onNavigate?: () => void;
};

/** Header search: live, ranked suggestions from every entity the user may see. */
export function SearchAutocomplete({ className, autoFocus, onNavigate }: Props) {
  const router = useRouter();
  const { openTask, warmTask } = useStaffTaskModal();
  const [q, setQ] = useState("");
  const [open, setOpen] = useState(false);
  const [highlighted, setHighlighted] = useState(false);
  const s = useSearchSuggestions(q);

  const groups = useMemo(
    () => (s.data ? resultGroups(s.data).filter((g) => g.items.length > 0) : []),
    [s.data]
  );
  const typed = normalizeQuery(q);
  const loading = typed.length > 0 && (s.isDebouncing || (s.isFetching && !s.data));
  const empty = !!s.data && !s.isFetching && !hasResults(groups);
  const offline = typeof navigator !== "undefined" && !navigator.onLine;
  const error = s.error as Error | null;

  const go = (href: string) => {
    setOpen(false);
    onNavigate?.();
    const taskId = /^\/tasks\/(\d+)$/.exec(href)?.[1];
    if (taskId) openTask(Number(taskId), document.activeElement as HTMLElement | null);
    else router.push(href);
  };

  return (
    <Autocomplete.Root
      items={groups}
      value={q}
      onValueChange={(value) => {
        setQ(value);
        if (value) setOpen(true);
      }}
      open={open}
      onOpenChange={setOpen}
      filter={null}
      mode="list"
      autoHighlight={false}
      openOnInputClick
      onItemHighlighted={(item) => setHighlighted(item !== undefined)}
      itemToStringValue={(row: ResultRow) => row.title}
    >
      <div className={cn("relative", className)}>
        <Search
          size={16}
          strokeWidth={1.75}
          className="pointer-events-none absolute top-1/2 left-2.5 -translate-y-1/2 text-text-subtlest"
        />
        <Autocomplete.Input
          autoFocus={autoFocus}
          aria-label="Search"
          placeholder="Search"
          className="h-8 w-full min-w-0 rounded-md border border-border-strong bg-surface pr-8 pl-8 text-sm text-text transition-colors outline-none placeholder:text-text-subtlest hover:bg-surface-hover focus:border-primary focus:bg-surface focus:ring-1 focus:ring-primary"
          onFocus={() => setOpen(true)}
          onKeyDown={(e) => {
            // Enter with nothing highlighted opens the best match.
            const first = groups[0]?.items[0];
            if (e.key === "Enter" && !highlighted && first && !loading && !error) {
              e.preventDefault();
              go(first.href);
            }
          }}
        />
        {q && (
          <Autocomplete.Clear
            aria-label="Clear search"
            className="absolute top-1/2 right-1.5 flex size-5 -translate-y-1/2 items-center justify-center rounded-sm text-text-subtle hover:bg-surface-pressed focus-visible:outline-2 focus-visible:outline-focus"
          >
            <X size={14} strokeWidth={2} />
          </Autocomplete.Clear>
        )}
      </div>

      <Autocomplete.Portal>
        <Autocomplete.Positioner align="start" sideOffset={6} collisionPadding={8} className="z-[60] outline-none">
          <Autocomplete.Popup className="w-[var(--anchor-width)] max-w-[calc(100vw-1rem)] overflow-hidden rounded-md border border-border bg-popover text-popover-foreground shadow-overlay">
            {typed.length === 0 ? (
              <div className="p-3">
                <p className="px-1 pb-1 text-xs font-medium text-text-subtlest">Search across your campaign</p>
                <ul className="flex flex-col text-sm text-text-subtle">
                  <li className="rounded-md px-2 py-1.5">Booth number — <span className="text-text">14</span></li>
                  <li className="rounded-md px-2 py-1.5">Village or person — <span className="text-text">Ravi</span></li>
                  <li className="rounded-md px-2 py-1.5">Phone — <span className="text-text">9800000000</span></li>
                  <li className="rounded-md px-2 py-1.5">Task or issue — <span className="text-text">#12</span></li>
                </ul>
              </div>
            ) : loading ? (
              <div aria-busy="true" role="status" aria-label="Searching" className="flex flex-col gap-2 p-3">
                {Array.from({ length: 3 }, (_, i) => (
                  <div key={i} aria-hidden="true" className="flex min-h-12 items-center gap-3 px-2 py-1">
                    <Skeleton className="size-8 shrink-0 rounded-md" />
                    <div className="flex min-w-0 flex-1 flex-col gap-2">
                      <Skeleton className="h-4 w-36 max-w-full" />
                      <Skeleton className="h-3 w-24 max-w-full" />
                    </div>
                  </div>
                ))}
              </div>
            ) : error ? (
              <div role="alert" className="flex flex-col items-start gap-1 p-4 text-sm">
                <p className="flex items-center gap-2 font-medium text-text">
                  {offline ? <WifiOff size={16} strokeWidth={1.75} /> : <SearchX size={16} strokeWidth={1.75} />}
                  {offline ? "You're offline" : "Search failed"}
                </p>
                <p className="text-text-subtle">
                  {offline ? "Check your connection and try again." : error.message || "Something went wrong."}
                </p>
                {!offline && (
                  <button
                    type="button"
                    onClick={() => s.retry()}
                    className="rounded-sm font-medium text-text underline underline-offset-4 focus-visible:outline-2 focus-visible:outline-focus"
                  >
                    Try again
                  </button>
                )}
              </div>
            ) : empty ? (
              <div className="flex flex-col gap-1 p-4 text-sm">
                <p className="font-medium text-text">No matches for “{s.query}”</p>
                <p className="text-text-subtle">Try a booth number, village, person, phone or #issue.</p>
              </div>
            ) : (
              <Autocomplete.List className="max-h-[min(24rem,60vh)] overflow-y-auto overscroll-contain p-1 outline-none">
                {(group: ResultGroup) => (
                  <Autocomplete.Group key={group.value} items={group.items} className="pb-1 last:pb-0">
                    <Autocomplete.GroupLabel className="block px-2 pt-2 pb-1 text-xs font-medium text-text-subtlest select-none">
                      {group.value}
                    </Autocomplete.GroupLabel>
                    <Autocomplete.Collection>
                      {(row: ResultRow) => (
                        <Autocomplete.Item
                          key={row.key}
                          value={row}
                          onClick={() => go(row.href)}
                          onPointerEnter={() => { const id = /^\/tasks\/(\d+)$/.exec(row.href)?.[1]; if (id) warmTask(Number(id)); }}
                          onFocus={() => { const id = /^\/tasks\/(\d+)$/.exec(row.href)?.[1]; if (id) warmTask(Number(id)); }}
                          className="flex cursor-default items-center gap-3 rounded-md px-2 py-2 outline-none select-none data-highlighted:bg-surface-hover"
                        >
                          <span className="flex size-8 shrink-0 items-center justify-center rounded-md bg-neutral-subtle text-text-subtle">
                            <row.icon size={16} strokeWidth={1.75} />
                          </span>
                          <span className="min-w-0 flex-1">
                            <span className="block truncate text-sm font-medium text-text">{row.title}</span>
                            <span className="flex items-center justify-between gap-2">
                              <span className="flex min-w-0 items-center gap-1.5">
                                {row.dot && (
                                  <span
                                    className="size-1.5 shrink-0 rounded-full"
                                    style={{ background: row.dot }}
                                    role="img"
                                    aria-label={row.dotLabel}
                                  />
                                )}
                                <span className="truncate text-xs text-text-subtle">{row.subtitle}</span>
                              </span>
                              {row.trailing !== undefined &&
                                (row.tone ? (
                                  <Lozenge tone={row.tone}>{row.trailing}</Lozenge>
                                ) : (
                                  <span className="shrink-0 text-xs tabular-nums text-text-subtle">{row.trailing}</span>
                                ))}
                            </span>
                          </span>
                        </Autocomplete.Item>
                      )}
                    </Autocomplete.Collection>
                  </Autocomplete.Group>
                )}
              </Autocomplete.List>
            )}
          </Autocomplete.Popup>
        </Autocomplete.Positioner>
      </Autocomplete.Portal>
    </Autocomplete.Root>
  );
}
