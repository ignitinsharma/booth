import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";
import { cn } from "@/lib/utils";

type Booth = { id: number; number: number; village: string; selected: boolean; covered?: boolean };

type Props = {
  booths: Booth[];
  summary: string;
  onToggle: (id: number) => void;
  /** Quick links under the chips, e.g. "Select all", "Clear". */
  shortcuts: { label: string; onClick: () => void }[];
  /** Quiet hint after the shortcuts. */
  legend?: string;
  label?: string;
};

/** Round booth-number chips to tick. A dashed border marks `covered: false` (nobody assigned). */
export function BoothChipPicker({ booths, summary, onToggle, shortcuts, legend, label = "Booths" }: Props) {
  return (
    <fieldset className="flex flex-col gap-3">
      <legend className="mb-2 text-sm font-medium text-ink">
        {label} <span className="font-normal text-ink-muted">· {summary}</span>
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
                  aria-label={`Booth ${b.number}, ${b.village}${b.covered === false ? ", nobody assigned" : ""}`}
                  onClick={() => onToggle(b.id)}
                  className={cn(
                    "size-11 rounded-pill border text-sm font-medium tabular-nums transition-[background-color,color,transform] active:scale-95",
                    "focus-visible:ring-2 focus-visible:ring-ring/10 focus-visible:outline-0",
                    b.selected ? "border-transparent bg-dark text-dark-foreground" : "bg-surface text-ink hover:bg-surface-soft",
                    !b.selected && (b.covered === false ? "border-dashed border-ink-subtle" : "border-border")
                  )}
                />
              }
            >
              {b.number}
            </TooltipTrigger>
            <TooltipContent>
              {b.village}
              {b.covered === false && " · nobody assigned"}
            </TooltipContent>
          </Tooltip>
        ))}
      </div>
      <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs">
        {shortcuts.map((x) => (
          <button key={x.label} type="button" onClick={x.onClick} className="font-medium text-ink underline-offset-4 hover:underline">
            {x.label}
          </button>
        ))}
        {legend && <span className="text-ink-subtle">{legend}</span>}
      </div>
    </fieldset>
  );
}
