/** Booth health (services/stats.py): score ≥ 75 good, 50–74 attention, < 50 critical. */
export type Health = "good" | "attention" | "critical";

export const HEALTH: Record<Health, { label: string; color: string }> = {
  good: { label: "Good", color: "var(--color-data-green)" },
  attention: { label: "Attention", color: "var(--color-data-orange)" },
  critical: { label: "Critical", color: "var(--color-data-red)" },
};
