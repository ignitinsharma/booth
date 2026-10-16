import Link from "next/link";
import { DonutChart } from "@/components/charts/DonutChart";
import { StatLegend, type LegendItem } from "@/components/shared/StatLegend";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { plural } from "@/lib/format";

type Props = { total: number; uncovered: number; segments: LegendItem[] };

export function HealthCard({ total, uncovered, segments }: Props) {
  return (
    <Card>
      <CardHeader>
        <CardTitle>Booth health</CardTitle>
      </CardHeader>
      <CardContent className="flex flex-col gap-4">
        <DonutChart segments={segments} centerValue={total} centerLabel="booths" />
        <StatLegend items={segments} />
        {uncovered > 0 && (
          <Link
            href="/booths?filter=Uncovered"
            className="rounded-md px-2 text-xs text-text-subtle underline-offset-4 hover:text-text hover:underline"
          >
            {plural(uncovered, "booth")} with nobody assigned
          </Link>
        )}
      </CardContent>
    </Card>
  );
}
