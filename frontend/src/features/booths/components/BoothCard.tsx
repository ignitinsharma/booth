import Link from "next/link";
import { Card } from "@/components/ui/card";

type Props = {
  id: number;
  number: number;
  village: string;
  electorsText: string;
  peopleText: string;
  workText: string;
  score: number;
  overdue: number;
  health: { label: string; color: string };
};

/** One booth in the list. The whole card links to the booth and lifts on hover. */
export function BoothCard({ id, number, village, electorsText, peopleText, workText, score, overdue, health }: Props) {
  return (
    <Link
      href={`/booths/${id}`}
      className="group rounded-card focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-dark"
    >
      <Card className="h-full gap-3 px-5 transition-[translate,box-shadow] duration-200 group-hover:-translate-y-0.5 group-hover:shadow-pop">
        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0">
            <h2 className="text-base font-semibold text-ink">Booth {number}</h2>
            <p className="truncate text-xs text-ink-muted">
              {village} · {electorsText}
            </p>
          </div>
          <span className="flex shrink-0 items-center gap-1.5 rounded-pill bg-surface-soft px-2.5 py-1 text-xs font-medium text-ink">
            <span className="size-2 rounded-pill" style={{ background: health.color }} aria-hidden />
            {health.label}
          </span>
        </div>

        <p className="truncate text-sm">
          {peopleText ? <span className="text-ink">{peopleText}</span> : <span className="text-data-red">Nobody assigned</span>}
        </p>

        <div className="mt-auto flex items-center justify-between gap-3 border-t border-border/60 pt-3 text-xs text-ink-muted">
          <span className="truncate">
            {workText}
            {overdue > 0 && <span className="text-data-red"> · {overdue} overdue</span>}
          </span>
          <span className="shrink-0 tabular-nums" title="Health score">
            Score <span className="font-medium text-ink">{score}</span>
          </span>
        </div>
      </Card>
    </Link>
  );
}
