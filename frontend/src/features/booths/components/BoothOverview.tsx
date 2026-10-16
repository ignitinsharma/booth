import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { ProgressBar } from "@/components/ui/progress-bar";
import { cn } from "@/lib/utils";

type Props = {
  summary: { label: string; value: string; alert?: boolean }[];
  score: number;
  scoreParts: { key: string; label: string; value: number; weight: number; tone: "green" | "orange" | "red" }[];
};

export function BoothOverview({ summary, score, scoreParts }: Props) {
  return (
    <div className="grid grid-cols-1 items-start gap-4 lg:grid-cols-2">
      <Card>
        <CardHeader>
          <CardTitle>Summary</CardTitle>
        </CardHeader>
        <CardContent>
          <dl className="divide-y divide-border/60">
            {summary.map((row) => (
              <div key={row.label} className="flex items-center justify-between gap-4 py-2.5 text-sm">
                <dt className="text-text-subtle">{row.label}</dt>
                <dd className={cn("text-right tabular-nums text-text", row.alert && "text-danger")}>{row.value}</dd>
              </div>
            ))}
          </dl>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle className="flex items-baseline justify-between">
            Health score
            <span className="text-3xl font-medium tabular-nums">
              {score}
              <span className="text-sm text-text-subtle"> / 100</span>
            </span>
          </CardTitle>
        </CardHeader>
        <CardContent className="flex flex-col gap-4">
          {scoreParts.map((p) => (
            <ProgressBar key={p.key} label={p.label} hint={`${p.weight}%`} value={p.value} tone={p.tone} />
          ))}
          <p className="text-xs text-text-subtlest">
            Percentages are each part&apos;s weight in the score. The score is a prompt to look, not a verdict.
          </p>
        </CardContent>
      </Card>
    </div>
  );
}
