import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";
import { cn } from "@/lib/utils";

type Booth = { id: number; number: number; village: string; covered: boolean; selected: boolean };

type Props = {
  booths: Booth[];
  summary: string;
  onToggle: (id: number) => void;
  onSelectUncovered: () => void;
  onClear: () => void;
};

/** Round booth-number chips to tick. Dashed border = nobody assigned yet. */
export function BoothPicker({ booths, summary, onToggle, onSelectUncovered, onClear }: Props) {
  return (
    <fieldset className="flex flex-col gap-3">
      <legend className="mb-2 text-sm font-medium text-ink">
        Booths <span className="font-normal text-ink-muted">· {summary}</span>
      </legend>
      <div className="flex flex-wrap gap-2">
        {booths.map((b) => (
          <Tooltip key={b.id}>
            <TooltipTrigger
              render={
                <button
                  type="button"
                  role="checkbox"
                  aria-checked={b.selected}
                  aria-label={`Booth ${b.number}, ${b.village}${b.covered ? "" : ", nobody assigned"}`}
                  onClick={() => onToggle(b.id)}
                  className={cn(
                    "size-11 rounded-pill border text-sm font-medium tabular-nums transition-[background-color,color,transform] active:scale-95",
                    "focus-visible:ring-2 focus-visible:ring-ring/10 focus-visible:outline-0",
                    b.selected ? "border-transparent bg-dark text-dark-foreground" : "bg-surface text-ink hover:bg-surface-soft",
                    !b.selected && (b.covered ? "border-border" : "border-dashed border-ink-subtle")
                  )}
                />
              }
            >
              {b.number}
            </TooltipTrigger>
            <TooltipContent>
              {b.village}
              {!b.covered && " · nobody assigned"}
            </TooltipContent>
          </Tooltip>
        ))}
      </div>
      <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs">
        <button type="button" onClick={onSelectUncovered} className="font-medium text-ink underline-offset-4 hover:underline">
          Select all uncovered
        </button>
        <button type="button" onClick={onClear} className="font-medium text-ink underline-offset-4 hover:underline">
          Clear
        </button>
        <span className="text-ink-subtle">Dashed = nobody assigned yet</span>
      </div>
    </fieldset>
  );
}
