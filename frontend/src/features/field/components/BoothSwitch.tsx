import { PillTabs } from "@/components/ui/pill-tabs";
import type { useBoothSwitch } from "../hooks/useBoothSwitch";

/** Booth pills for people who cover more than one booth. */
export function BoothSwitch({ s }: { s: ReturnType<typeof useBoothSwitch> }) {
  if (!s.show) return null;
  return (
    <div className="flex flex-col gap-1">
      <PillTabs label="Current booth" items={s.items} value={s.value} onChange={s.switchTo} />
      {s.error && <p role="alert" className="text-sm text-data-red">{s.error}</p>}
    </div>
  );
}
