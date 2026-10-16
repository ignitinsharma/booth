import type { LozengeTone } from "@/components/ui/lozenge";

/** Booth health (services/stats.py): score ≥ 75 good, 50–74 attention, < 50 critical. */
export type Health = "good" | "attention" | "critical";

export const HEALTH: Record<Health, { label: string; color: string; tone: LozengeTone }> = {
  good: { label: "Good", color: "var(--color-data-green)", tone: "success" },
  attention: { label: "Attention", color: "var(--color-data-orange)", tone: "warning" },
  critical: { label: "Critical", color: "var(--color-data-red)", tone: "danger" },
};
