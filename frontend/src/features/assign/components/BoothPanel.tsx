"use client";

import { useCallback, useMemo, useRef, useState } from "react";
import { Button } from "@/components/ui/button";
import type { AssignOptions } from "@/features/people/types";
import { BoothFilters, type BoothFilter } from "./BoothFilters";
import { BoothGrid } from "./BoothGrid";

type Booth = AssignOptions["booths"][number];
type Props = {
  booths: Booth[];
  selected: Set<number>;
  baseline: Set<number>;
  ownerNames: Map<number, { id: number; name: string }[]>;
  personId?: number;
  selectedCount: number;
  onToggle: (id: number) => void;
  onSelect: (ids: number[]) => void;
  onClear: () => void;
};

export function BoothPanel({ booths, selected, baseline, ownerNames, personId, selectedCount, onToggle, onSelect, onClear }: Props) {
  const [query, setQuery] = useState("");
  const [filter, setFilter] = useState<BoothFilter>("all");
  const lastClicked = useRef<number | null>(null);
  const visible = useMemo(() => {
    const search = query.trim().toLocaleLowerCase();
    return booths.filter((booth) => {
      if (filter === "unassigned" && booth.covered) return false;
      if (filter === "mine" && !baseline.has(booth.id)) return false;
      return !search || String(booth.number).includes(search) || booth.village.toLocaleLowerCase().includes(search);
    });
  }, [booths, query, filter, baseline]);

  const handleToggle = useCallback((id: number, shift: boolean) => {
    if (shift && lastClicked.current !== null) {
      const start = visible.findIndex((booth) => booth.id === lastClicked.current);
      const end = visible.findIndex((booth) => booth.id === id);
      if (start !== -1 && end !== -1) onSelect(visible.slice(Math.min(start, end), Math.max(start, end) + 1).map((booth) => booth.id));
      else onToggle(id);
    } else onToggle(id);
    lastClicked.current = id;
  }, [visible, onSelect, onToggle]);

  return (
    <section aria-label="Booth selection" className="flex min-h-0 flex-col overflow-hidden rounded-xl border border-border bg-page">
      <div className="shrink-0 border-b border-border bg-surface p-3 lg:p-4">
        <div className="mb-3 flex items-center gap-2">
          <h3 className="text-base font-semibold text-text">Booths</h3>
          <span key={selectedCount} className="assign-count-pop rounded-full bg-primary-subtle px-2.5 py-0.5 text-xs font-medium tabular-nums text-primary-subtle-text">
            {selectedCount ? `${selectedCount} selected` : "none selected"}
          </span>
        </div>
        <BoothFilters query={query} onQueryChange={setQuery} filter={filter} onFilterChange={setFilter} />
      </div>

      <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain p-3 [scrollbar-width:thin] lg:p-4">
        {visible.length ? (
          <BoothGrid booths={visible} selected={selected} baseline={baseline} ownerNames={ownerNames} personId={personId} onToggle={handleToggle} />
        ) : <p className="py-8 text-center text-sm text-text-subtle">No booths match this filter.</p>}
      </div>

      <div className="flex shrink-0 flex-col gap-2 border-t border-border bg-surface p-3 lg:p-4">
        <div className="flex flex-wrap items-center gap-2">
          <Button type="button" size="sm" variant="outline" onClick={() => onSelect(visible.filter((booth) => !booth.covered).map((booth) => booth.id))}>Select all uncovered</Button>
          <Button type="button" size="sm" variant="ghost" onClick={onClear}>Clear</Button>
        </div>
        <div className="flex flex-wrap gap-x-3 gap-y-1 text-xs text-text-subtlest" aria-label="Booth states">
          <span className="inline-flex items-center gap-1"><span className="size-3 rounded-full border border-dashed border-text-subtlest" />Nobody assigned</span>
          <span className="inline-flex items-center gap-1"><span className="size-3 rounded-full border border-border-strong bg-neutral-subtle" />Assigned to others</span>
          <span className="inline-flex items-center gap-1"><span className="size-3 rounded-full border border-primary bg-primary-subtle" />This person&apos;s</span>
          <span className="inline-flex items-center gap-1"><span className="size-3 rounded-full bg-primary" />Selected</span>
        </div>
      </div>
    </section>
  );
}
