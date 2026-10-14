import { ActivityList, type ActivityItem } from "@/components/shared/ActivityList";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";

export function ActivityCard({ items }: { items: ActivityItem[] }) {
  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          Live activity
          <span className="size-2 animate-pulse rounded-pill bg-data-green" aria-label="updates automatically" />
        </CardTitle>
      </CardHeader>
      <CardContent>
        <ActivityList items={items} />
      </CardContent>
    </Card>
  );
}
