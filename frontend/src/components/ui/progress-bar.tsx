import { Progress, ProgressLabel, ProgressValue } from "@/components/ui/progress";
import { cn } from "@/lib/utils";

const TONES = {
  green: "[&_[data-slot=progress-indicator]]:bg-success",
  orange: "[&_[data-slot=progress-indicator]]:bg-data-orange",
  red: "[&_[data-slot=progress-indicator]]:bg-danger",
  blue: "[&_[data-slot=progress-indicator]]:bg-primary",
} as const;

type Props = { label?: string; value: number; tone?: keyof typeof TONES; hint?: string; className?: string; "aria-label"?: string };

/** Label + value + 8px rounded bar on a grey track (built on shadcn Progress). Without a label it is just the bar. */
export function ProgressBar({ label, value, tone = "blue", hint, className, "aria-label": ariaLabel }: Props) {
  return (
    <Progress
      value={value}
      aria-label={ariaLabel}
      className={cn(
        "gap-1.5 [&_[data-slot=progress-track]]:h-2 [&_[data-slot=progress-track]]:bg-track [&_[data-slot=progress-indicator]]:rounded-full [&_[data-slot=progress-track]]:rounded-full",
        TONES[tone],
        className
      )}
    >
      {label && (
        <>
          <ProgressLabel className="text-sm font-normal text-text">
            {label}
            {hint && <span className="ml-1.5 text-xs text-text-subtlest">{hint}</span>}
          </ProgressLabel>
          <ProgressValue className="text-sm text-text">{() => value}</ProgressValue>
        </>
      )}
    </Progress>
  );
}
