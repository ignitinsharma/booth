"use client";
import { CircleCheck, CloudOff, Download, Loader2, MapPin, MapPinOff, TriangleAlert, UsersRound } from "lucide-react";
import { PageHeader } from "@/components/layout/PageHeader";
import { EmptyState } from "@/components/shared/EmptyState";
import { StatTile } from "@/components/shared/StatTile";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { ChoiceGroup } from "@/components/ui/choice-group";
import { PageTabs } from "@/components/ui/page-tabs";
import { SkeletonRegion } from "@/components/skeleton/SkeletonRegion";
import { SkeletonStatCard } from "@/components/skeleton/SkeletonStatCard";
import { SkeletonTable } from "@/components/skeleton/SkeletonTable";
import { useReports } from "../hooks/useReports";
import { useInfiniteScroll } from "@/hooks/useInfiniteScroll";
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
  return <SkeletonTable columns={columns} />;
}

function SummarySkeleton() {
  return Array.from({ length: 4 }, (_, i) => <SkeletonStatCard key={i} iconVariant="bare" />);
}

export function ReportsScreen() {
  const r = useReports();
  const sentinel = useInfiniteScroll(!!r.hasNextPage && !r.isFetchingNextPage && !r.error, r.loadMore);

  return (
    <div className="flex flex-col gap-6">
      <PageHeader
        eyebrow={r.subtitle}
        title="Reports"
        actions={
          r.canExport && (
            <>
              <Button className="flex-1 sm:flex-none" onClick={() => void r.download("booths")} disabled={r.downloading !== null}>
                {r.downloading === "booths" ? <Loader2 className="animate-spin" /> : <Download />} Booths CSV
              </Button>
              <Button className="flex-1 sm:flex-none" variant="outline" onClick={() => void r.download("people")} disabled={r.downloading !== null}>
                {r.downloading === "people" ? <Loader2 className="animate-spin" /> : <Download />} People CSV
              </Button>
            </>
          )
        }
      />

      <ChoiceGroup label="Date range" items={r.ranges} value={r.range} onChange={r.setRange} />
      <PageTabs label="Report view" items={r.views} value={r.view} onChange={r.setView} />

      <div className="flex flex-col gap-8">
        {r.summaryError ? (
          <EmptyState icon={CloudOff} title="Couldn't load report totals" message={r.summaryError} action={<Button variant="outline" onClick={r.retrySummary}>Try again</Button>} />
        ) : (
          <SkeletonRegion label="Loading report totals" busy={r.summaryLoading}>
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
              {r.summaryLoading ? (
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
          </SkeletonRegion>
        )}

        {r.error && !r.hasRows ? (
          <EmptyState icon={CloudOff} title="Couldn't load reports" message={r.error} action={<Button variant="outline" onClick={r.retry}>Try again</Button>} />
        ) : r.view === "booths" ? (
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
                            <span className="shrink-0 whitespace-nowrap rounded-sm bg-neutral-subtle px-1.5 py-0.5 text-xs font-medium tabular-nums text-text">Booth {b.number}</span>
                            <span className="min-w-0 truncate text-sm text-text">{b.village}</span>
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
                  {r.isFetchingNextPage && <SkeletonRegion label="Loading more booths"><SkeletonTable columns={BOOTH_COLUMNS} rows={3} rowsOnly /></SkeletonRegion>}
                </CardContent>
              </Card>
            )}
            {r.error && <div role="alert" className="flex items-center gap-3 text-sm text-danger">{r.error}<Button variant="outline" onClick={r.retry}>Retry</Button></div>}
            {r.hasNextPage && !r.error && <div ref={sentinel} className="h-px" aria-hidden="true" />}
          </Section>
        ) : (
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
                  {r.isFetchingNextPage && <SkeletonRegion label="Loading more people"><SkeletonTable columns={PEOPLE_COLUMNS} rows={3} rowsOnly /></SkeletonRegion>}
                </CardContent>
              </Card>
            )}
            {r.error && <div role="alert" className="flex items-center gap-3 text-sm text-danger">{r.error}<Button variant="outline" onClick={r.retry}>Retry</Button></div>}
            {r.hasNextPage && !r.error && <div ref={sentinel} className="h-px" aria-hidden="true" />}
          </Section>
        )}
      </div>
    </div>
  );
}
