import { cn } from "@/lib/utils";

type Props = {
  constituencies: { id: number; name: string }[];
  selected: number[];
  onToggle: (id: number) => void;
};

/** Constituency names as pills to tick (same look as the booth chips). */
export function ConstituencyPicker({ constituencies, selected, onToggle }: Props) {
  if (constituencies.length === 0) return <p className="text-sm text-text-subtle">Add a constituency from Import CSV on the Booths page first.</p>;
  return (
    <div className="flex flex-wrap gap-2">
      {constituencies.map((c) => {
        const on = selected.includes(c.id);
        return (
          <button
            key={c.id}
            type="button"
            role="checkbox"
            aria-checked={on}
            onClick={() => onToggle(c.id)}
            className={cn(
              "h-9 rounded-md border px-4 text-sm transition-[background-color,color,transform] focus-visible:ring-2 focus-visible:ring-ring/10 focus-visible:outline-0",
              on ? "border-transparent bg-primary text-text-inverse" : "border-border bg-surface text-text hover:bg-surface-hover"
            )}
          >
            {c.name}
          </button>
        );
      })}
    </div>
  );
}
