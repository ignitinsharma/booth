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
  /** Use a dense responsive grid when the picker has a wide desktop panel. */
  layout?: "wrap" | "grid";
  /** Keep long booth lists contained inside a scrollable viewport. */
  scrollable?: boolean;
};

/** Round booth-number chips to tick. A dashed border marks `covered: false` (nobody assigned). */
export function BoothChipPicker({ booths, summary, onToggle, shortcuts, legend, label = "Booths", layout = "wrap", scrollable = false }: Props) {
  return (
    <fieldset className="flex min-w-0 flex-col gap-3">
      <legend className="mb-1 flex flex-wrap items-baseline justify-between gap-x-3 gap-y-1 text-sm font-medium text-text">
        <span>{label}</span>
        <span className="text-xs font-normal text-text-subtle">{summary}</span>
      </legend>
      <div className={cn(
        "min-w-0",
        scrollable && "max-h-[min(22em,45vh)] overflow-y-auto overscroll-contain rounded-lg border border-border bg-page p-3",
        layout === "grid" ? "grid grid-cols-[repeat(auto-fill,minmax(3rem,1fr))] items-start justify-items-start gap-2" : "flex flex-wrap gap-2"
      )}>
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
                    "size-11 rounded-full border text-sm font-medium tabular-nums transition-[background-color,color,transform]",
                    "focus-visible:ring-2 focus-visible:ring-ring/10 focus-visible:outline-0",
                    b.selected ? "border-transparent bg-primary text-text-inverse" : "bg-surface text-text hover:bg-surface-hover",
                    !b.selected && (b.covered === false ? "border-dashed border-text-subtlest" : "border-border")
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
      <div className="flex flex-wrap items-center gap-x-4 gap-y-2 border-t border-border pt-3 text-xs">
        {shortcuts.map((x) => (
          <button key={x.label} type="button" onClick={x.onClick} className="font-medium text-text underline-offset-4 hover:underline">
            {x.label}
          </button>
        ))}
        {legend && (
          <span className="inline-flex items-center gap-1.5 text-text-subtlest">
            <span className="size-3 rounded-full border border-dashed border-text-subtlest" aria-hidden />
            {legend}
          </span>
        )}
      </div>
    </fieldset>
  );
}
