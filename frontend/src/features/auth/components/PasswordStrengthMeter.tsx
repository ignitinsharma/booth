import { ProgressBar } from "@/components/ui/progress-bar";
import { cn } from "@/lib/utils";

const LEVELS = [
  { label: "Too weak", tone: "red", text: "text-danger" },
  { label: "Weak", tone: "red", text: "text-danger" },
  { label: "Fair", tone: "orange", text: "text-warning-subtle-text" },
  { label: "Good", tone: "green", text: "text-success" },
  { label: "Strong", tone: "green", text: "text-success" },
] as const;

/** Guidance only: length plus character variety, not a second validation authority. */
function scorePassword(password: string) {
  const variety = [/[a-z]/, /[A-Z]/, /\d/, /[^A-Za-z0-9]/].filter((rule) => rule.test(password)).length;
  let score = 0;
  if (password.length >= 8) score += 1;
  if (password.length >= 12) score += 1;
  if (variety >= 2) score += 1;
  if (variety >= 3) score += 1;
  return score;
}

export function PasswordStrengthMeter({ password }: { password: string }) {
  const score = scorePassword(password);
  const level = LEVELS[score];

  return (
    <div className="flex flex-col gap-1.5">
      <div className="flex items-center justify-between text-xs">
        <span className="text-text-subtle">Password strength</span>
        <span role="status" aria-live="polite" className={cn("font-medium", level.text)}>
          {level.label}
        </span>
      </div>
      <div aria-hidden className="flex gap-1">
        {[1, 2, 3, 4].map((segment) => (
          <ProgressBar
            key={segment}
            value={segment <= score ? 100 : 0}
            tone={level.tone}
            className="min-w-0 flex-1 gap-0"
          />
        ))}
      </div>
    </div>
  );
}
