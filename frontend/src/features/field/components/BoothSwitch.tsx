import { ChoiceGroup } from "@/components/ui/choice-group";
import type { useBoothSwitch } from "../hooks/useBoothSwitch";

/** Booth pills for people who cover more than one booth. */
export function BoothSwitch({ s }: { s: ReturnType<typeof useBoothSwitch> }) {
  if (!s.show) return null;
  return (
    <div className="flex flex-col gap-1">
      <ChoiceGroup label="Current booth" items={s.items} value={s.value} onChange={s.switchTo} />
      {s.error && <p role="alert" className="text-sm text-danger">{s.error}</p>}
    </div>
  );
}
