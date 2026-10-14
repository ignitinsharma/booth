import { Progress, ProgressLabel, ProgressValue } from "@/components/ui/progress";
import { cn } from "@/lib/utils";

const TONES = {
  green: "[&_[data-slot=progress-indicator]]:bg-data-green",
  orange: "[&_[data-slot=progress-indicator]]:bg-data-orange",
  red: "[&_[data-slot=progress-indicator]]:bg-data-red",
  dark: "[&_[data-slot=progress-indicator]]:bg-dark",
} as const;

type Props = { label: string; value: number; tone?: keyof typeof TONES; hint?: string };

/** Label + value + thin rounded bar on a grey track (built on shadcn Progress). */
export function ProgressBar({ label, value, tone = "dark", hint }: Props) {
  return (
    <Progress
      value={value}
      className={cn(
        "gap-1.5 [&_[data-slot=progress-track]]:h-1.5 [&_[data-slot=progress-track]]:bg-track [&_[data-slot=progress-indicator]]:rounded-pill",
        TONES[tone]
      )}
    >
      <ProgressLabel className="text-sm font-normal text-ink">
        {label}
        {hint && <span className="ml-1.5 text-xs text-ink-subtle">{hint}</span>}
      </ProgressLabel>
      <ProgressValue className="text-sm text-ink">{() => value}</ProgressValue>
    </Progress>
  );
}
