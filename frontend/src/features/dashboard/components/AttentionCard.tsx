import { CircleCheck } from "lucide-react";
import { ListRow } from "@/components/shared/ListRow";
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
              <ListRow
                key={b.id}
                href={`/booths/${b.id}`}
                title={`Booth ${b.number} · ${b.village}`}
                subtitle={b.detail}
                dot={b.color}
                dotLabel={b.status}
                trailing={<span title="Health score">{b.score}</span>}
              />
            ))}
          </ul>
        )}
      </CardContent>
    </Card>
  );
}
