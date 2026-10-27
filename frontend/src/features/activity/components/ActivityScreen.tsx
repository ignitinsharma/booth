"use client";
import { CircleCheck, CloudOff, Download, House, Loader2, MapPin, MapPinOff } from "lucide-react";
import { PageHeader } from "@/components/layout/PageHeader";
import { ActivityList } from "@/components/shared/ActivityList";
import { EmptyState } from "@/components/shared/EmptyState";
import { StatTile } from "@/components/shared/StatTile";
import { SkeletonRegion } from "@/components/skeleton/SkeletonRegion";
import { SkeletonStatCard } from "@/components/skeleton/SkeletonStatCard";
import { SkeletonTable } from "@/components/skeleton/SkeletonTable";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { ChoiceGroup } from "@/components/ui/choice-group";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { PageTabs } from "@/components/ui/page-tabs";
import { SearchInput } from "@/components/ui/search-input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { useInfiniteScroll } from "@/hooks/useInfiniteScroll";
import { ReportHeader, ReportRow } from "@/features/reports/components/ReportRow";
import { useActivity } from "../hooks/useActivity";

const COLUMNS = "md:grid md:grid-cols-[minmax(0,1fr)_minmax(0,1fr)_minmax(0,1fr)_repeat(2,minmax(0,0.6fr))_minmax(0,2fr)_repeat(2,minmax(0,0.7fr))_1rem] md:items-center md:gap-3";

export function ActivityScreen() {
  const a = useActivity();
  const sentinel = useInfiniteScroll(!!a.hasNextPage && !a.isFetchingNextPage && !a.error, a.loadMore);
  const days = new Map<string, typeof a.items>();
  for (const item of a.items) days.set(item.day, [...(days.get(item.day) ?? []), item]);
  const boothItems = [{ value: "all", label: "All booths" },
    ...a.boothOptions.map((item) => ({ value: String(item.id), label: item.label }))];
  const personItems = [{ value: "all", label: "All people" },
    ...a.personOptions.map((item) => ({ value: String(item.id), label: item.label }))];

  return (
    <div className="flex flex-col gap-6">
      <PageHeader eyebrow="Field work and team events" title="Activity" actions={a.canExport &&
        <Button onClick={() => void a.download()} disabled={a.downloading}>
          {a.downloading ? <Loader2 className="animate-spin" /> : <Download />} Export CSV
        </Button>} />

      <Card size="sm" className="gap-4 px-4 py-4">
        <ChoiceGroup label="Date range" items={[
          { value: "1", label: "Today" }, { value: "7", label: "Last 7 days" },
          { value: "30", label: "Last 30 days" },
        ]} value={a.preset} onChange={(value) => a.setPreset(Number(value))} />
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          <div className="flex flex-col gap-2"><Label htmlFor="activity-from">From</Label>
            <Input id="activity-from" type="date" value={a.from} onChange={(event) => a.setFrom(event.target.value)} /></div>
          <div className="flex flex-col gap-2"><Label htmlFor="activity-to">To</Label>
            <Input id="activity-to" type="date" value={a.to} onChange={(event) => a.setTo(event.target.value)} /></div>
          <div className="flex flex-col gap-2"><Label htmlFor="activity-person">Person</Label>
            <Select items={personItems} value={a.personId} onValueChange={(value) => a.setPerson(String(value))}>
              <SelectTrigger id="activity-person" className="w-full"><SelectValue /></SelectTrigger>
              <SelectContent>{personItems.map((item) =>
                <SelectItem key={item.value} value={item.value}>{item.label}</SelectItem>)}</SelectContent>
            </Select></div>
          <div className="flex flex-col gap-2"><Label htmlFor="activity-type">Type</Label>
            <Select items={a.kinds} value={a.kind} onValueChange={(value) => a.setKind(value as typeof a.kind)}>
              <SelectTrigger id="activity-type" className="w-full"><SelectValue /></SelectTrigger>
              <SelectContent>{a.kinds.map((item) =>
                <SelectItem key={item.value} value={item.value}>{item.label}</SelectItem>)}</SelectContent>
            </Select></div>
        </div>
        <div className="grid gap-3 sm:grid-cols-2">
          <div className="flex flex-col gap-2">
            <Label htmlFor="activity-booth">Booth</Label>
            <Select items={boothItems} value={a.boothId} onValueChange={(value) => a.setBooth(String(value))}>
              <SelectTrigger id="activity-booth" className="w-full"><SelectValue /></SelectTrigger>
              <SelectContent>{boothItems.map((item) =>
                <SelectItem key={item.value} value={item.value}>{item.label}</SelectItem>)}</SelectContent>
            </Select>
          </div>
          <div className="flex flex-col gap-2"><span className="text-sm font-medium text-text">Search booths</span>
            <SearchInput placeholder="Search booth number or village" value={a.boothSearch} onChange={a.setBoothSearch}
              className="sm:basis-auto!" /></div>
        </div>
        {a.optionsError && <p role="alert" className="text-sm text-danger">Couldn&apos;t load filter choices: {a.optionsError}</p>}
      </Card>

      <SkeletonRegion label="Loading activity totals" busy={a.isLoading}>
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-5">
          {a.isLoading || !a.stats ? Array.from({ length: 5 }, (_, index) =>
            <SkeletonStatCard key={index} iconVariant="bare" />) : <>
            <StatTile label="Updates submitted" value={a.stats.updates_submitted} icon={CircleCheck} iconStyle="primary" />
            <StatTile label="Households visited" value={a.stats.households_visited} icon={House} iconStyle="primary" />
            <StatTile label="Booths reported" value={a.stats.booths_reported} icon={MapPin} iconStyle="primary" />
            <StatTile label="Booths not reported" value={a.stats.booths_not_reported} icon={MapPinOff} iconStyle="primary" />
            <StatTile label="Tasks completed" value={a.stats.tasks_completed} icon={CircleCheck} iconStyle="primary" />
          </>}
        </div>
      </SkeletonRegion>

      <PageTabs<"feed" | "table"> label="Activity view" items={[{ value: "feed", label: "Feed" }, { value: "table", label: "Table" }]}
        value={a.view} onChange={a.setView} />
      {a.view === "table" && <div className="flex justify-end"><Button variant="outline" size="sm"
        onClick={() => a.setOrder(a.order === "desc" ? "asc" : "desc")}>
        Date: {a.order === "desc" ? "newest first" : "oldest first"}
      </Button></div>}

      {a.error && !a.hasRows ? (
        <EmptyState icon={CloudOff} title="Couldn&apos;t load activity" message={a.error}
          action={<Button variant="outline" onClick={a.retry}>Try again</Button>} />
      ) : a.isLoading ? (
        <SkeletonRegion label="Loading activity"><SkeletonTable columns={COLUMNS} rows={5} /></SkeletonRegion>
      ) : !a.hasRows ? (
        <EmptyState icon={CircleCheck} title="No activity in this range" message="Try a different date or filter." />
      ) : a.view === "feed" ? (
        <div className="flex flex-col gap-6">
          {[...days].map(([day, items]) => <section key={day} className="flex flex-col gap-3">
            <h2 className="text-sm font-semibold text-text">{new Date(`${day}T12:00:00`).toLocaleDateString(undefined,
              { weekday: "long", day: "numeric", month: "long", year: "numeric" })}</h2>
            <Card size="sm" className="px-4 py-4"><ActivityList items={items} staff /></Card>
          </section>)}
        </div>
      ) : (
        <Card size="sm"><CardContent className="px-2">
          <ReportHeader columns={COLUMNS} labels={["Booth", "Person", "Date", "Households", "Tasks done", "Notes / action", "Type", "Old problem"]} />
          <ul>{a.items.map((item) => <ReportRow key={item.id} href={item.booth_id ? `/booths/${item.booth_id}` : "/activity"}
            columns={COLUMNS} title={<span className="truncate text-sm font-medium text-text">
              {item.booth_number ? `Booth ${item.booth_number} · ${item.booth_village ?? ""}` : "Organisation"}</span>}
            stats={[
              { label: "Person", value: item.actor },
              { label: "Date", value: `${item.day} ${item.time}` },
              { label: "Households", value: item.daily_update?.households_visited ?? "—" },
              { label: "Tasks done", value: item.daily_update?.tasks_completed_24h ?? "—" },
              { label: "Notes", value: <span className="line-clamp-2 whitespace-pre-wrap">{item.daily_update?.summary || item.action}</span> },
              { label: "Type", value: item.kind },
              { label: "Old problem", value: item.daily_update?.has_problem === null || !item.daily_update
                ? "—" : item.daily_update.has_problem ? "Yes" : "No" },
            ]} />)}</ul>
          {a.isFetchingNextPage && <SkeletonRegion label="Loading more activity"><SkeletonTable columns={COLUMNS} rows={3} rowsOnly /></SkeletonRegion>}
        </CardContent></Card>
      )}
      {a.error && a.hasRows && <div role="alert" className="flex items-center gap-3 text-sm text-danger">
        {a.error}<Button variant="outline" onClick={a.retry}>Retry</Button></div>}
      {a.hasNextPage && !a.error && <div ref={sentinel} className="h-px" aria-hidden="true" />}
    </div>
  );
}
