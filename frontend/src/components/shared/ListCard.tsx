import { Card, CardContent } from "@/components/ui/card";
import { ClipboardList } from "lucide-react";
import { EmptyState } from "@/components/shared/EmptyState";
import { ListRow } from "./ListRow";

type Row = React.ComponentProps<typeof ListRow> & { key: string | number };

type Props = { rows: Row[]; empty: string; emptyDescription?: string; footer?: React.ReactNode };

/** A card holding ListRows, with a quiet empty message and an optional footer action. */
export function ListCard({ rows, empty, emptyDescription, footer }: Props) {
  return (
    <Card size="sm">
      <CardContent className="px-2">
        {rows.length === 0 ? (
          <EmptyState size="compact" icon={ClipboardList} title={empty} description={emptyDescription} />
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
