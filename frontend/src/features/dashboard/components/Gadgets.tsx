import Link from "next/link";
import { Activity, AlertTriangle, CalendarCheck, ChevronRight, CircleCheck, Clock, FileText, MapPin, UserX } from "lucide-react";
import { ActivityList, type ActivityItem } from "@/components/shared/ActivityList";
import { Gadget } from "@/components/shared/Gadget";
import { EmptyState } from "@/components/shared/EmptyState";
import { StatLegend, type LegendItem } from "@/components/shared/StatLegend";
import { Lozenge, type LozengeTone } from "@/components/ui/lozenge";
import { Button } from "@/components/ui/button";
import { SkeletonList } from "@/components/skeleton/SkeletonList";
import { SkeletonRegion } from "@/components/skeleton/SkeletonRegion";
import { plural } from "@/lib/format";
import { cn } from "@/lib/utils";
import { TaskDetailLink } from "@/features/tasks/components/TaskDetailLink";
import type { Announcement } from "@/features/announcements/types";
import { useAssignStore } from "@/features/assign/store";

const ROW = "group flex min-h-10 items-center gap-3 px-4 py-2 transition-colors hover:bg-surface-hover focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-focus";

/** Compact headline numbers; each links to its page. */
export function OverviewGadget({ items, className }: {
  items: { label: string; value: number; href?: string; alert?: boolean }[];
  className?: string;
}) {
  return (
    <Gadget title="Overview" padding="none" className={cn("md:col-span-12 xl:col-span-4", className)}>
      <dl className="grid h-full grid-cols-2 gap-px bg-border md:grid-cols-4 xl:grid-cols-2">
        {items.map((i) => {
          const body = (
            <>
              <dt className="text-xs font-medium text-text-subtle">{i.label}</dt>
              <dd className={cn("text-2xl font-semibold tabular-nums text-text", i.alert && "text-danger")}>{i.value}</dd>
            </>
          );
          const cell = "flex h-full flex-col justify-center gap-1 bg-surface px-4 py-3 transition-colors";
          return i.href ? (
            <Link key={i.label} href={i.href} className={cn(cell, "hover:bg-surface-hover focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-focus")}>
              {body}
            </Link>
          ) : (
            <div key={i.label} className={cell}>{body}</div>
          );
        })}
      </dl>
    </Gadget>
  );
}

export function HealthGadget({ total, uncovered, segments, leadingCause, canAssign }: { total: number; uncovered: number; segments: LegendItem[]; leadingCause: { text: string; href?: string } | null; canAssign: boolean }) {
  const good = segments.find((segment) => segment.label === "Good")?.value ?? 0;
  return (
    <Gadget title="Booth health" footer={{ href: "/booths", label: "See all booths" }} className="md:col-span-6 xl:col-span-6">
      {total === 0 ? (
        <EmptyState icon={MapPin} title="No booths yet" message="Booth health will appear here once booths are added." size="compact" variant="inline" />
      ) : (
        <div className="flex flex-col gap-4">
          <p className="text-lg font-semibold tabular-nums text-text">{good} of {total} booths are healthy</p>
          <div role="img" aria-label={segments.map((segment) => `${segment.label}: ${segment.value} of ${total} booths`).join("; ")} className="flex h-3 w-full overflow-hidden rounded-full bg-track">
            {segments.filter((segment) => segment.value > 0).map((segment) => (
              <span key={segment.label} className="min-w-3" style={{ flexGrow: segment.value, flexBasis: 0, backgroundColor: segment.color }} />
            ))}
          </div>
          <StatLegend items={segments} />
          {leadingCause && (leadingCause.href ? <Link href={leadingCause.href} className="text-sm text-primary hover:underline focus-visible:outline-2 focus-visible:outline-focus">{leadingCause.text}</Link> : <p className="text-sm text-text-subtle">{leadingCause.text}</p>)}
          {canAssign && uncovered > 0 && <Button className="self-start" onClick={() => useAssignStore.getState().open()}>Assign people to {plural(uncovered, "booth")}</Button>}
        </div>
      )}
    </Gadget>
  );
}

type AttentionRow = { key: string; count: number; sentence: string; href: string; severity: "danger" | "warning"; booths: { id: number; number: number; village: string }[]; detail?: string };
const ATTENTION_ICONS = { no_assignment: UserX, serious_issues: AlertTriangle, overdue_tasks: Clock, inactive_3_days: Activity, no_updates_7_days: FileText } as const;

export function AttentionGadget({ rows }: { rows: AttentionRow[] }) {
  return (
    <Gadget title="Needs your attention" meta={rows.length || undefined} padding="none" className="md:col-span-6 xl:col-span-6">
      {rows.length === 0 ? (
        <EmptyState icon={CircleCheck} title="All clear" message="No booths need attention right now." size="compact" variant="inline" className="px-4 pb-3" />
      ) : (
        <ul className="divide-y divide-border border-t border-border">
          {rows.slice(0, 5).map((r) => {
            const Icon = ATTENTION_ICONS[r.key as keyof typeof ATTENTION_ICONS];
            return <li key={r.key}>
              <Link href={r.href} className={ROW}>
                <Icon size={16} strokeWidth={1.75} className="shrink-0 text-text-subtle" aria-hidden />
                <span className={cn("size-2 shrink-0 rounded-full", r.severity === "danger" ? "bg-danger" : "bg-warning")} aria-hidden />
                <span className="min-w-0 flex-1">
                  <span className="block text-sm font-medium text-text">{r.sentence}</span>
                  {r.detail && <span className="block text-xs text-text-subtle">{r.detail}</span>}
                  {r.booths.length > 0 && <span className="block text-xs text-text-subtle">{r.booths.map((booth) => `Booth ${booth.number} · ${booth.village}`).join(", ")}</span>}
                </span>
                <ChevronRight size={16} strokeWidth={1.75} className="shrink-0 text-text-subtlest" aria-hidden />
              </Link>
            </li>;
          })}
        </ul>
      )}
    </Gadget>
  );
}

export function IssuesGadget({ rows }: { rows: { label: string; value: number; tone: LozengeTone; href: string }[] }) {
  return (
    <Gadget title="Open issues" padding="none" footer={{ href: "/issues", label: "See all issues" }} className="md:col-span-6 xl:col-span-4 self-start h-auto!">
      {rows.every((row) => row.value === 0) ? <EmptyState icon={CircleCheck} title="All clear" message="No open issues right now." size="compact" variant="inline" className="px-4 pb-3" /> :
      <ul className="divide-y divide-border border-t border-border">
        {rows.map((r) => (
          <li key={r.label}>
            <Link href={r.href} className={ROW}>
              <Lozenge tone={r.tone}>{r.label}</Lozenge>
              <span className="ml-auto text-lg font-semibold tabular-nums text-text">{r.value}</span>
            </Link>
          </li>
        ))}
      </ul>}
    </Gadget>
  );
}

type OverdueRow = { id: number; title: string; booth: string; assignee: string; due: string; priority: { label: string; tone: LozengeTone } | null };

export function OverdueTasksGadget({ rows, count, loading }: { rows: OverdueRow[]; count: number; loading: boolean }) {
  return (
    <Gadget title="Overdue tasks" meta={loading ? undefined : count} padding="none" footer={{ href: "/tasks?status=overdue", label: "See all overdue tasks" }} className="md:col-span-6 xl:col-span-4 self-start h-auto!">
      {loading ? (
        <SkeletonRegion label="Loading overdue tasks" className="px-4 pb-2">
          <SkeletonList count={3} compact />
        </SkeletonRegion>
      ) : rows.length === 0 ? (
        <EmptyState icon={CalendarCheck} title="Nothing overdue" message="Nice work." size="compact" variant="inline" className="px-4 pb-3" />
      ) : (
        <ul className="divide-y divide-border border-t border-border">
          {rows.map((t) => (
            <li key={t.id}>
              <TaskDetailLink id={t.id} className={cn(ROW, "w-full text-left")}>
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-sm font-medium text-text">
                    <span className="font-normal tabular-nums text-text-subtlest">#{t.id}</span> {t.title}
                  </span>
                  <span className="block truncate text-xs text-text-subtle">
                    {t.booth} · {t.assignee} · <span className="text-danger">{t.due}</span>
                  </span>
                </span>
                {t.priority && <Lozenge tone={t.priority.tone}>{t.priority.label}</Lozenge>}
              </TaskDetailLink>
            </li>
          ))}
        </ul>
      )}
    </Gadget>
  );
}

export function ActivityGadget({ items }: { items: ActivityItem[] }) {
  return (
    <Gadget
      title="Activity stream"
      meta={<span className="inline-flex items-center gap-1.5 text-xs"><span className="size-1.5 motion-safe:animate-pulse rounded-full bg-success" aria-hidden /> Live</span>}
      className="md:col-span-6 xl:col-span-4"
    >
      <div className="max-h-96 overflow-y-auto pr-1">
        <ActivityList items={items} empty="Nothing has happened yet today." />
      </div>
    </Gadget>
  );
}

export function AnnouncementsGadget({ rows, loading, error, retry }: {
  rows: Announcement[]; loading: boolean; error: string; retry: () => void;
}) {
  return (
    <Gadget title="Announcements" padding="none" footer={{ href: "/announcements", label: "See all announcements" }} className="md:col-span-6 xl:col-span-4 self-start h-auto!">
      {loading ? (
        <SkeletonRegion label="Loading announcements" className="px-4 pb-2"><SkeletonList count={3} compact /></SkeletonRegion>
      ) : error ? (
        <div className="px-4 pb-3 text-sm text-text-subtle">Couldn’t load announcements. <Button variant="link" size="xs" onClick={retry}>Try again</Button></div>
      ) : rows.length === 0 ? (
        <p className="px-4 pb-3 text-sm text-text-subtle">No announcements yet</p>
      ) : (
        <ul className="divide-y divide-border border-t border-border">
          {rows.map((a) => (
            <li key={a.id}>
              <Link href={`/announcements?id=${a.id}`} className={ROW}>
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-sm font-medium text-text">{a.title}</span>
                  <span className="block truncate text-xs text-text-subtle">{a.relative_time ?? a.when} · {a.created_by ?? "Unknown publisher"}</span>
                  {a.require_ack && <span className="block text-xs tabular-nums text-text-subtle">{a.acknowledged} of {a.recipients} acknowledged</span>}
                </span>
                <ChevronRight size={16} strokeWidth={1.75} className="shrink-0 text-text-subtlest" aria-hidden />
              </Link>
            </li>
          ))}
        </ul>
      )}
    </Gadget>
  );
}
