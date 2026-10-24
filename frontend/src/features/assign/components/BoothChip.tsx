import { memo } from "react";
import { Check } from "lucide-react";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";
import type { AssignOptions } from "@/features/people/types";
import { cn } from "@/lib/utils";

export type BoothOption = AssignOptions["booths"][number];

type Props = {
  booth: BoothOption;
  selected: boolean;
  previouslyAssigned: boolean;
  otherOwners: string;
  onToggle: (id: number, shift: boolean) => void;
  locked?: boolean;
};

export const BoothChip = memo(function BoothChip({ booth, selected, previouslyAssigned, otherOwners, onToggle, locked = false }: Props) {
  const pendingAdd = selected && !previouslyAssigned;
  const current = selected && previouslyAssigned;
  const assignedOther = otherOwners !== "" || (booth.covered && !previouslyAssigned);
  const tooltip = previouslyAssigned && !selected
    ? `${booth.village} · pending removal from this person${otherOwners ? ` · also assigned to ${otherOwners}` : ""}`
    : `${booth.village} · ${current ? `assigned to this person${otherOwners ? ` and ${otherOwners}` : ""}` : otherOwners ? `assigned to ${otherOwners}` : assignedOther ? "assigned to another person" : "nobody assigned"}`;

  return (
    <Tooltip>
      <TooltipTrigger render={
        <button
          type="button"
          data-booth-id={booth.id}
          aria-pressed={selected}
          aria-label={`Booth ${booth.number}, ${tooltip}`}
          disabled={locked}
          onClick={(event) => onToggle(booth.id, event.shiftKey)}
          className={cn(
            "relative inline-flex size-11 items-center justify-center rounded-full border text-sm font-medium tabular-nums transition-[background-color,border-color,color,transform] duration-[120ms] ease-out active:scale-[0.92] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus disabled:pointer-events-none disabled:opacity-50 motion-reduce:transition-none motion-reduce:active:scale-100",
            pendingAdd && "border-primary bg-primary text-text-inverse",
            current && "border-primary bg-primary-subtle text-primary-subtle-text",
            !selected && assignedOther && "border-border-strong bg-neutral-subtle text-text",
            !selected && !assignedOther && "border-dashed border-text-subtlest bg-transparent text-text hover:bg-surface-hover"
          )}
        >
          {booth.number}
          {pendingAdd && <Check size={12} strokeWidth={2} className="absolute -right-1 -top-1 rounded-full bg-primary text-text-inverse" aria-hidden />}
        </button>
      } />
      <TooltipContent>{tooltip}</TooltipContent>
    </Tooltip>
  );
});
