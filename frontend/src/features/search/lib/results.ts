import { CircleAlert, ClipboardList, MapPin, UserRound, type LucideIcon } from "lucide-react";
import { plural } from "@/lib/format";
import { ISSUE_STATUS, TASK_STATUS } from "@/lib/status";
import type { LozengeTone } from "@/components/ui/lozenge";
import type { SearchResults } from "../types";

/** One clickable search result, already shaped for a list row or an autocomplete item. */
export type ResultRow = {
  key: string;
  href: string;
  icon: LucideIcon;
  title: string;
  subtitle: string;
  trailing?: string;
  tone?: LozengeTone;
  dot?: string;
  dotLabel?: string;
};

export type ResultGroup = { value: string; items: ResultRow[] };

/**
 * The one place that turns API results into rows. Ranked per entity by the
 * server; groups keep a stable order (booths, people, tasks, issues) so the
 * panel never reshuffles between keystrokes.
 */
export function resultGroups(data: SearchResults): ResultGroup[] {
  return [
    {
      value: "Booths",
      items: data.booths.map((b) => ({
        key: `b${b.id}`,
        href: `/booths/${b.id}`,
        icon: MapPin,
        title: `Booth ${b.number} · ${b.village}`,
        subtitle: b.constituency,
        trailing: plural(b.people, "person", "people"),
      })),
    },
    {
      value: "People",
      items: data.people.map((p) => ({
        key: `p${p.id}`,
        href: `/people/${p.id}`,
        icon: UserRound,
        title: p.name,
        subtitle: `${p.phone} · ${p.booths}`,
      })),
    },
    {
      value: "Tasks",
      items: data.tasks.map((t) => {
        const status = TASK_STATUS[t.status];
        return {
          key: `t${t.id}`,
          href: `/tasks/${t.id}`,
          icon: ClipboardList,
          title: t.title,
          subtitle: `#${t.id} · Booth ${t.booth_number} · ${t.assignee ?? "Unassigned"}`,
          trailing: status.label,
          tone: status.tone,
          dot: status.color,
          dotLabel: status.label,
        };
      }),
    },
    {
      value: "Issues",
      items: data.issues.map((i) => {
        const status = ISSUE_STATUS[i.status];
        return {
          key: `i${i.id}`,
          href: `/issues/${i.id}`,
          icon: CircleAlert,
          title: `#${i.id} · Booth ${i.booth_number}`,
          subtitle: i.text,
          trailing: status.label,
          tone: status.tone,
          dot: status.color,
          dotLabel: status.label,
        };
      }),
    },
  ];
}

export function hasResults(groups: ResultGroup[]): boolean {
  return groups.some((g) => g.items.length > 0);
}
