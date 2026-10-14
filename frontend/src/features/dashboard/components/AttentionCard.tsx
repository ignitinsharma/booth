import Link from "next/link";
import { ChevronRight, CircleCheck } from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import type { AttentionBooth } from "../types";

type Row = AttentionBooth & { detail: string; color: string };

export function AttentionCard({ rows }: { rows: Row[] }) {
  return (
    <Card>
      <CardHeader>
        <CardTitle>Needs your attention</CardTitle>
      </CardHeader>
      <CardContent className="px-2">
        {rows.length === 0 ? (
          <p className="flex items-center gap-2 px-3 py-6 text-sm text-ink-muted">
            <CircleCheck size={18} strokeWidth={1.75} className="text-data-green" /> Every booth is in good shape.
          </p>
        ) : (
          <ul className="flex flex-col">
            {rows.map((b) => (
              <li key={b.id}>
                <Link
                  href={`/booths/${b.id}`}
                  className="group flex items-center gap-3 rounded-item px-3 py-3 transition-colors hover:bg-surface-soft focus-visible:outline-2 focus-visible:outline-dark"
                >
                  <span className="size-2 shrink-0 rounded-pill" style={{ background: b.color }} aria-label={b.status} />
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-sm font-semibold text-ink">
                      Booth {b.number} · {b.village}
                    </span>
                    <span className="block truncate text-xs text-ink-muted">{b.detail}</span>
                  </span>
                  <span className="text-sm font-medium tabular-nums text-ink-muted" title="Health score">
                    {b.score}
                  </span>
                  <ChevronRight
                    size={16}
                    strokeWidth={1.75}
                    className="-ml-1 text-ink-subtle opacity-0 transition-opacity group-hover:opacity-100"
                  />
                </Link>
              </li>
            ))}
          </ul>
        )}
      </CardContent>
    </Card>
  );
}
