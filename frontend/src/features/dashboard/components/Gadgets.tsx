import Link from "next/link";
import { CheckCheck, ChevronRight } from "lucide-react";
import { EmptyState } from "@/components/shared/EmptyState";
import { DonutChart } from "@/components/charts/DonutChart";
import { ActivityList, type ActivityItem } from "@/components/shared/ActivityList";
import { Gadget } from "@/components/shared/Gadget";
import { StatLegend, type LegendItem } from "@/components/shared/StatLegend";
import { Lozenge, type LozengeTone } from "@/components/ui/lozenge";
import { Skeleton } from "@/components/ui/skeleton";
import { plural } from "@/lib/format";
import { cn } from "@/lib/utils";
import { TaskDetailLink } from "@/features/tasks/components/TaskDetailLink";

const ROW = "group flex min-h-10 items-center gap-3 px-4 py-2 transition-colors hover:bg-surface-hover focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-focus";

/** One strip of headline numbers; each links to its page. */
export function OverviewGadget({ items }: { items: { label: string; value: number; href?: string; alert?: boolean }[] }) {
  return (
    <Gadget title="Overview" padding="none" className="xl:col-span-12">
      <dl className="grid grid-cols-2 divide-border md:grid-cols-4 md:divide-x">
        {items.map((i) => {
          const body = (
            <>
              <dt className="text-xs font-medium text-text-subtle">{i.label}</dt>
              <dd className={cn("text-2xl font-semibold tabular-nums text-text", i.alert && "text-danger")}>{i.value}</dd>
            </>
          );
          return i.href ? (
            <Link key={i.label} href={i.href} className="flex flex-col gap-1 px-4 py-3 transition-colors hover:bg-surface-hover focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-focus">
              {body}
            </Link>
          ) : (
            <div key={i.label} className="flex flex-col gap-1 px-4 py-3">{body}</div>
          );
        })}
      </dl>
    </Gadget>
  );
}

export function HealthGadget({ total, uncovered, segments }: { total: number; uncovered: number; segments: LegendItem[] }) {
  return (
    <Gadget title="Booth health" footer={{ href: "/booths", label: "See all booths" }} className="md:col-span-6 xl:col-span-4">
      <div className="flex flex-col gap-4">
        <DonutChart segments={segments} centerValue={total} centerLabel="booths" size={152} />
        <StatLegend items={segments} />
        {uncovered > 0 && (
          <Link href="/booths?filter=Uncovered" className="flex items-center gap-2 rounded-md px-2 py-1.5 text-sm text-text-subtle hover:bg-surface-hover">
            <Lozenge tone="danger">{uncovered}</Lozenge> {plural(uncovered, "booth")} with nobody assigned
          </Link>
        )}
      </div>
    </Gadget>
  );
}

type AttentionRow = { id: number; key: string; title: string; detail: string; score: number; health: { label: string; tone: LozengeTone } };

/** Lowest-scoring booths, as Jira-style issue rows: key, summary, lozenge, score. */
export function AttentionGadget({ rows }: { rows: AttentionRow[] }) {
  return (
    <Gadget title="Needs your attention" meta={rows.length || undefined} padding="none" footer={{ href: "/booths?filter=Critical", label: "See critical booths" }} className="md:col-span-6 xl:col-span-8">
      {rows.length === 0 ? (
        <EmptyState size="compact" icon={CheckCheck} title="Every booth is in good shape." className="mx-4 mb-2 w-auto" />
      ) : (
        <ul className="divide-y divide-border border-t border-border">
          {rows.map((r) => (
            <li key={r.id}>
              <Link href={`/booths/${r.id}`} className={ROW}>
                <span className="w-12 shrink-0 text-sm font-medium tabular-nums text-text-subtle">{r.key}</span>
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-sm font-medium text-text">{r.title}</span>
                  <span className="block truncate text-xs text-text-subtle">{r.detail}</span>
                </span>
                <Lozenge tone={r.health.tone}>{r.health.label}</Lozenge>
                <span className="w-8 shrink-0 text-right text-sm font-semibold tabular-nums text-text">{r.score}</span>
                <ChevronRight size={16} strokeWidth={1.75} className="hidden shrink-0 text-text-subtlest sm:block" />
              </Link>
            </li>
          ))}
        </ul>
      )}
    </Gadget>
  );
}

export function IssuesGadget({ rows }: { rows: { label: string; value: number; tone: LozengeTone; href: string }[] }) {
  return (
    <Gadget title="Open issues" padding="none" footer={{ href: "/issues", label: "See all issues" }} className="md:col-span-6 xl:col-span-4">
      <ul className="divide-y divide-border border-t border-border">
        {rows.map((r) => (
          <li key={r.label}>
            <Link href={r.href} className={ROW}>
              <Lozenge tone={r.tone}>{r.label}</Lozenge>
              <span className="ml-auto text-lg font-semibold tabular-nums text-text">{r.value}</span>
            </Link>
          </li>
        ))}
      </ul>
    </Gadget>
  );
}

type OverdueRow = { id: number; title: string; booth: string; assignee: string; due: string; priority: { label: string; tone: LozengeTone } | null };

export function OverdueTasksGadget({ rows, count, loading }: { rows: OverdueRow[]; count: number; loading: boolean }) {
  return (
    <Gadget title="Overdue tasks" meta={loading ? undefined : count} padding="none" footer={{ href: "/tasks?status=overdue", label: "See all overdue tasks" }} className="md:col-span-6 xl:col-span-4">
      {loading ? (
        <div aria-busy aria-label="Loading overdue tasks" className="flex flex-col gap-2 px-4 pb-2">
          {[0, 1, 2].map((i) => <Skeleton key={i} className="h-10" />)}
        </div>
      ) : rows.length === 0 ? (
        <div className="px-4 pb-2"><EmptyState size="compact" icon={CheckCheck} title="Nothing overdue. Nice work." /></div>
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
      meta={<span className="inline-flex items-center gap-1.5 text-xs"><span className="size-1.5 animate-pulse rounded-full bg-success" aria-hidden /> Live</span>}
      className="md:col-span-6 xl:col-span-4"
    >
      <div className="max-h-96 overflow-y-auto pr-1">
        <ActivityList items={items} empty="Nothing has happened yet today." />
      </div>
    </Gadget>
  );
}
