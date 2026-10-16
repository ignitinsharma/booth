import { ArrowUpRight } from "lucide-react";
import { Card, CardAction, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { IconButton } from "@/components/ui/icon-button";
import { cn } from "@/lib/utils";

type Props = { urgent: number; open: number; resolved: number };

export function IssuesCard({ urgent, open, resolved }: Props) {
  const stats = [
    { label: "Urgent", value: urgent, className: urgent > 0 ? "text-danger" : "text-text" },
    { label: "Open", value: open, className: "text-text" },
    { label: "Resolved this week", value: resolved, className: "text-text" },
  ];
  return (
    <Card>
      <CardHeader>
        <CardTitle>Open issues</CardTitle>
        <CardAction>
          <IconButton href="/issues" icon={ArrowUpRight} label="Open issue board" size="sm" />
        </CardAction>
      </CardHeader>
      <CardContent>
        <div className="grid grid-cols-3 gap-2">
          {stats.map((s) => (
            <div key={s.label}>
              <div className={cn("text-2xl font-medium tabular-nums", s.className)}>{s.value}</div>
              <div className="text-xs text-text-subtle">{s.label}</div>
            </div>
          ))}
        </div>
      </CardContent>
    </Card>
  );
}
