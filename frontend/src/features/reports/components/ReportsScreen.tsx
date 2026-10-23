"use client";
import { CircleCheck, CloudOff, Download, MapPin, MapPinOff, TriangleAlert, UsersRound } from "lucide-react";
import { PageHeader } from "@/components/layout/PageHeader";
import { EmptyState } from "@/components/shared/EmptyState";
import { StatTile } from "@/components/shared/StatTile";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { ChoiceGroup } from "@/components/ui/choice-group";
import { Skeleton } from "@/components/ui/skeleton";
import { cn } from "@/lib/utils";
import { useReports } from "../hooks/useReports";
import { ReportHeader, ReportRow } from "./ReportRow";

const BOOTH_COLUMNS =
  "md:grid md:grid-cols-[minmax(0,2.4fr)_repeat(6,minmax(0,0.8fr))_1rem] md:items-center md:gap-4";
const PEOPLE_COLUMNS =
  "md:grid md:grid-cols-[minmax(0,2fr)_minmax(0,1.2fr)_repeat(4,minmax(0,0.8fr))_minmax(0,1fr)_1rem] md:items-center md:gap-4";

function Section({ title, hint, children }: { title: string; hint?: string; children: React.ReactNode }) {
  return (
    <section className="flex flex-col gap-3">
      <h2 className="text-sm font-medium text-text">
        {title}
        {hint && <span className="ml-2 font-normal text-text-subtlest">{hint}</span>}
      </h2>
      {children}
    </section>
  );
}

function TableSkeleton({ columns }: { columns: string }) {
  return (
    <Card size="sm" aria-hidden="true">
      <CardContent className="flex flex-col gap-2 px-2">
        <div className="hidden h-8 items-center gap-4 px-3 md:flex">
          <Skeleton className="h-3 w-24" />
          <Skeleton className="h-3 w-16" />
        </div>
        {Array.from({ length: 6 }, (_, i) => (
          <div key={i} className={cn("min-h-12 px-3 py-3", columns)}>
            <Skeleton className="h-5 w-36 max-w-full" />
            <div className="flex flex-wrap gap-3 md:contents">
              {Array.from({ length: 6 }, (_, j) => <Skeleton key={j} className="h-4 w-12" />)}
            </div>
          </div>
        ))}
      </CardContent>
    </Card>
  );
}

function SummarySkeleton() {
  return Array.from({ length: 4 }, (_, i) => (
    <Card key={i} size="sm" aria-hidden="true" className="flex-row items-center gap-4 px-5">
      <span className="flex size-8 shrink-0 items-center justify-center"><Skeleton className="size-5" /></span>
      <div className="flex flex-col gap-2">
        <Skeleton className="h-7 w-12" />
        <Skeleton className="h-3 w-24" />
      </div>
    </Card>
  ));
}

export function ReportsScreen() {
  const r = useReports();

  return (
    <div className="flex flex-col gap-6">
      <PageHeader
        eyebrow={r.subtitle}
        title="Reports"
        actions={
          r.canExport && (
            <>
              <Button className="flex-1 sm:flex-none" nativeButton={false} render={<a href={r.csv.booths} download />}>
                <Download /> Booths CSV
              </Button>
              <Button className="flex-1 sm:flex-none" variant="outline" nativeButton={false} render={<a href={r.csv.people} download />}>
                <Download /> People CSV
              </Button>
            </>
          )
        }
      />

      <ChoiceGroup label="Date range" items={r.ranges} value={r.range} onChange={r.setRange} />

      {r.error ? (
        <EmptyState icon={CloudOff} title="Couldn't load reports" message={r.error} action={<Button variant="outline" onClick={r.retry}>Try again</Button>} />
      ) : (
        <div role="region" aria-busy={r.isLoading} aria-label="Report results" className="flex flex-col gap-8">
          {r.isLoading && <p role="status" className="sr-only">Loading report for {r.ranges.find((range) => range.value === r.range)?.label}</p>}
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
            {r.isLoading ? (
              <SummarySkeleton />
            ) : r.summary ? (
              <>
                <StatTile label="Booths" value={r.summary.booths} icon={MapPin} iconStyle="primary" />
                <StatTile label="Tasks completed" value={r.summary.done} icon={CircleCheck} iconStyle="primary" />
                <StatTile label="Issues raised" value={r.summary.issues} icon={TriangleAlert} iconStyle="primary" />
                <StatTile label="Booths with nobody" value={r.summary.uncovered} icon={MapPinOff} iconStyle="primary" href="/booths?filter=Uncovered" />
              </>
            ) : (
              <SummarySkeleton />
            )}
          </div>

          <Section title="Booth performance" hint="lowest score first">
            {r.isLoading ? (
              <TableSkeleton columns={BOOTH_COLUMNS} />
            ) : r.booths.length === 0 ? (
              <EmptyState icon={MapPin} title="No booths yet" message="Booths in your constituencies show up here." />
            ) : (
              <Card size="sm">
                <CardContent className="px-2">
                  <ReportHeader columns={BOOTH_COLUMNS} labels={["Booth", "People", "Completed", "Overdue", "Open issues", "Updates", "Score"]} />
                  <ul className="flex flex-col">
                    {r.booths.map((b) => (
                      <ReportRow
                        key={b.id}
                        href={`/booths/${b.id}`}
                        columns={BOOTH_COLUMNS}
                        title={
                          <>
                            <span className="rounded-sm bg-neutral-subtle px-1.5 py-0.5 text-xs font-medium tabular-nums text-text">Booth {b.number}</span>
                            <span className="truncate text-sm text-text">{b.village}</span>
                          </>
                        }
                        stats={[
                          { label: "People", value: b.people, className: b.people === 0 ? "text-danger" : undefined },
                          { label: "Completed", value: b.done },
                          { label: "Overdue", value: b.overdue, className: b.overdue > 0 ? "text-danger" : undefined },
                          { label: "Open issues", value: b.open_issues },
                          { label: "Updates", value: b.updates },
                          { label: "Score", value: <span className="font-semibold" style={{ color: b.health.color }}>{b.score}</span> },
                        ]}
                      />
                    ))}
                  </ul>
                </CardContent>
              </Card>
            )}
          </Section>

          <Section title="People performance">
            {r.isLoading ? (
              <TableSkeleton columns={PEOPLE_COLUMNS} />
            ) : r.people.length === 0 ? (
              <EmptyState icon={UsersRound} title="No people yet" message="People assigned to your booths show up here." />
            ) : (
              <Card size="sm">
                <CardContent className="px-2">
                  <ReportHeader columns={PEOPLE_COLUMNS} labels={["Person", "Booths", "Completed", "Overdue now", "Issues raised", "Daily updates", "Last seen"]} />
                  <ul className="flex flex-col">
                    {r.people.map((p) => (
                      <ReportRow
                        key={p.id}
                        href={`/people/${p.id}`}
                        columns={PEOPLE_COLUMNS}
                        title={<span className="truncate text-sm font-semibold text-text">{p.name}</span>}
                        stats={[
                          { label: "Booths", value: p.boothsLabel },
                          { label: "Completed", value: p.done },
                          { label: "Overdue now", value: p.overdue, className: p.overdue > 0 ? "text-danger" : undefined },
                          { label: "Issues raised", value: p.issues },
                          { label: "Daily updates", value: p.updates },
                          { label: "Last seen", value: p.last_seen, className: "text-text-subtlest md:text-xs" },
                        ]}
                      />
                    ))}
                  </ul>
                </CardContent>
              </Card>
            )}
          </Section>
        </div>
      )}
    </div>
  );
}
