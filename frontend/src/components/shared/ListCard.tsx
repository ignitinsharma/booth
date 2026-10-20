import { Card, CardContent } from "@/components/ui/card";
import { ListRow } from "./ListRow";

type Row = React.ComponentProps<typeof ListRow> & { key: string | number };

type Props = { rows: Row[]; empty: React.ReactNode; footer?: React.ReactNode };

/** A card holding ListRows, with a quiet empty message and an optional footer action. */
export function ListCard({ rows, empty, footer }: Props) {
  return (
    <Card size="sm">
      <CardContent className="px-2">
        {rows.length === 0 ? (
          <div className="m-2 rounded-lg border border-dashed border-border px-4 py-6 text-center text-sm text-text-subtle">{empty}</div>
        ) : (
          <ul className="flex flex-col">
            {rows.map(({ key, ...row }) => <ListRow key={key} {...row} />)}
          </ul>
        )}
        {footer && <div className="px-3 pt-2 pb-1">{footer}</div>}
      </CardContent>
    </Card>
  );
}
