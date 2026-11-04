import Link from "next/link";
import { Card } from "@/components/ui/card";
import { Lozenge, type LozengeTone } from "@/components/ui/lozenge";

type Props = {
  id: number;
  number: number;
  village: string;
  electorsText: string;
  peopleText: string;
  workText: string;
  score: number;
  onHold: number;
  overdue: number;
  health: { label: string; color: string; tone: LozengeTone };
};

/** One booth in the list. The whole card links to the booth and lifts on hover. */
export function BoothCard({ id, number, village, electorsText, peopleText, workText, score, onHold, overdue, health }: Props) {
  return (
    <Link
      href={`/booths/${id}`}
      className="group rounded-lg focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus"
    >
      <Card className="h-full gap-3 px-5 transition-colors duration-200 hover:bg-surface-hover">
        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0">
            <h2 className="text-base font-semibold text-text">Booth {number}</h2>
            <p className="truncate text-xs text-text-subtle">
              {village} · {electorsText}
            </p>
          </div>
          <Lozenge tone={health.tone}>{health.label}</Lozenge>
        </div>

        <p className="truncate text-sm">
          {peopleText ? <span className="text-text">{peopleText}</span> : <span className="text-danger">Nobody assigned</span>}
        </p>

        <div className="mt-auto flex items-center justify-between gap-3 border-t border-border/60 pt-3 text-xs text-text-subtle">
          <span className="truncate">
            {workText}
            {onHold > 0 && <span className="text-warning-subtle-text"> · {onHold} on hold</span>}
            {overdue > 0 && <span className="text-danger"> · {overdue} overdue</span>}
          </span>
          <span className="shrink-0 tabular-nums" title="Health score">
            Score <span className="font-medium text-text">{score}</span>
          </span>
        </div>
      </Card>
    </Link>
  );
}
