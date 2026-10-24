import Link from "next/link";
import { ArrowRight, CircleCheck } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import type { Org } from "../types";

type Props = { totals: Org["totals"] };

export function OrgStaffingCard({ totals }: Props) {
  const hasBooths = totals.booths > 0;
  const hasWorkers = totals.active_field_people > 0;
  const hasGaps = totals.uncovered_booths > 0 || totals.unassigned_field_people > 0;

  return (
    <Card className="h-full">
      <CardHeader>
        <CardTitle>Staffing</CardTitle>
      </CardHeader>
      <CardContent className="flex flex-1 flex-col gap-6">
        <dl className="grid grid-cols-2 gap-4">
          <div>
            <dt className="text-xs text-text-subtle">Active field people</dt>
            <dd className="text-xl font-semibold tabular-nums text-text">{totals.active_field_people}</dd>
          </div>
          <div>
            <dt className="text-xs text-text-subtle">Inactive field people</dt>
            <dd className="text-xl font-semibold tabular-nums text-text">{totals.inactive_field_people}</dd>
          </div>
          <div>
            <dt className="text-xs text-text-subtle">Without a booth</dt>
            <dd className="text-xl font-semibold tabular-nums text-text">{totals.unassigned_field_people}</dd>
          </div>
          <div>
            <dt className="text-xs text-text-subtle">Supervisors</dt>
            <dd className="text-xl font-semibold tabular-nums text-text">{totals.supervisors}</dd>
          </div>
        </dl>

        <div className="mt-auto border-t border-border pt-4">
          <h3 className="font-semibold text-text">Next actions</h3>
          {!hasBooths ? (
            <p className="mt-2 text-sm text-text-subtle">
              Add booths on the <Link href="/booths" className="text-primary hover:underline">Booths page</Link> to start tracking coverage.
            </p>
          ) : !hasGaps ? (
            <p className="mt-2 flex items-center gap-2 text-sm text-text-subtle">
              <CircleCheck size={16} className="shrink-0 text-success" /> All booths are covered and every active field person has a booth.
            </p>
          ) : (
            <div className="mt-3 flex flex-col gap-3">
              {!hasWorkers && (
                <p className="text-sm text-text-subtle">
                  Add or activate field people on the <Link href="/people" className="text-primary hover:underline">People page</Link>, then assign them to booths.
                </p>
              )}
              <div className="flex flex-wrap gap-2">
                {totals.uncovered_booths > 0 && (
                  <Button nativeButton={false} render={<Link href="/booths?filter=Uncovered" />}>
                    Review {totals.uncovered_booths} uncovered {totals.uncovered_booths === 1 ? "booth" : "booths"}
                    <ArrowRight size={16} />
                  </Button>
                )}
                {totals.unassigned_field_people > 0 && (
                  <Button variant={totals.uncovered_booths > 0 ? "outline" : "default"} nativeButton={false}
                    render={<Link href="/people?filter=Unassigned" />}>
                    Assign {totals.unassigned_field_people} {totals.unassigned_field_people === 1 ? "person" : "people"}
                    <ArrowRight size={16} />
                  </Button>
                )}
              </div>
            </div>
          )}
        </div>
      </CardContent>
    </Card>
  );
}
