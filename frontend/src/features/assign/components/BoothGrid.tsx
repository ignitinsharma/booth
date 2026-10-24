import type { KeyboardEvent } from "react";
import { BoothChip, type BoothOption } from "./BoothChip";

type Props = {
  booths: BoothOption[];
  selected: Set<number>;
  baseline: Set<number>;
  ownerNames: Map<number, { id: number; name: string }[]>;
  personId?: number;
  onToggle: (id: number, shift: boolean) => void;
};

function moveFocus(event: KeyboardEvent<HTMLDivElement>) {
  if (!["ArrowLeft", "ArrowRight", "ArrowUp", "ArrowDown"].includes(event.key)) return;
  if (!(event.target instanceof HTMLButtonElement)) return;
  const buttons = [...event.currentTarget.querySelectorAll<HTMLButtonElement>("button[data-booth-id]:not(:disabled)")];
  const current = event.target.getBoundingClientRect();
  const cx = current.left + current.width / 2;
  const cy = current.top + current.height / 2;
  const horizontal = event.key === "ArrowLeft" || event.key === "ArrowRight";
  const sign = event.key === "ArrowRight" || event.key === "ArrowDown" ? 1 : -1;
  let next: HTMLButtonElement | undefined;
  let best = Infinity;
  for (const button of buttons) {
    if (button === event.target) continue;
    const rect = button.getBoundingClientRect();
    const dx = rect.left + rect.width / 2 - cx;
    const dy = rect.top + rect.height / 2 - cy;
    const primary = horizontal ? dx : dy;
    if (primary * sign <= 0) continue;
    if (horizontal && Math.abs(dy) > current.height / 2) continue;
    const distance = Math.abs(primary) + (horizontal ? Math.abs(dy) : Math.abs(dx) * 2);
    if (distance < best) { best = distance; next = button; }
  }
  if (next) { event.preventDefault(); next.focus(); }
}

export function BoothGrid({ booths, selected, baseline, ownerNames, personId, onToggle }: Props) {
  return (
    <div role="group" aria-label="Booths" onKeyDown={moveFocus} className="grid grid-cols-[repeat(auto-fill,minmax(3.25rem,1fr))] justify-items-center gap-2">
      {booths.map((booth) => (
        <BoothChip
          key={booth.id}
          booth={booth}
          selected={selected.has(booth.id)}
          previouslyAssigned={baseline.has(booth.id)}
          otherOwners={(ownerNames.get(booth.id) ?? []).filter((owner) => owner.id !== personId).map((owner) => owner.name).join(", ")}
          onToggle={onToggle}
        />
      ))}
    </div>
  );
}
