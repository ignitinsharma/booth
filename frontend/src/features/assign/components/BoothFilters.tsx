import { Input } from "@/components/ui/input";
import { cn } from "@/lib/utils";

export type BoothFilter = "all" | "unassigned" | "mine";

type Props = {
  query: string;
  onQueryChange: (value: string) => void;
  filter: BoothFilter;
  onFilterChange: (value: BoothFilter) => void;
};

const FILTERS: { value: BoothFilter; label: string }[] = [
  { value: "all", label: "All" },
  { value: "unassigned", label: "Unassigned" },
  { value: "mine", label: "Assigned to this person" },
];

export function BoothFilters({ query, onQueryChange, filter, onFilterChange }: Props) {
  return (
    <div className="flex flex-col gap-3">
      <Input aria-label="Find booth number or name" value={query} onChange={(event) => onQueryChange(event.target.value)} placeholder="Find booth number or name" />
      <div className="flex flex-wrap gap-2" aria-label="Filter booths">
        {FILTERS.map((item) => (
          <button
            key={item.value}
            type="button"
            aria-pressed={filter === item.value}
            onClick={() => onFilterChange(item.value)}
            className={cn(
              "min-h-8 rounded-full border px-3 text-xs font-medium transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus",
              filter === item.value ? "border-primary bg-primary-subtle text-primary-subtle-text" : "border-border bg-surface text-text-subtle hover:bg-surface-hover"
            )}
          >
            {item.label}
          </button>
        ))}
      </div>
    </div>
  );
}
