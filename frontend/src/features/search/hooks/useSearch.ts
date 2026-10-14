"use client";
import { useQuery } from "@tanstack/react-query";
import { useSearchParams } from "next/navigation";
import { plural } from "@/lib/format";
import { searchApi } from "../api";
import type { IssueStatus } from "../types";

const ISSUE_STATUS: Record<IssueStatus, { label: string; color: string }> = {
  open: { label: "Open", color: "var(--color-data-red)" },
  ack: { label: "Acknowledged", color: "var(--color-data-orange)" },
  resolved: { label: "Resolved", color: "var(--color-data-green)" },
  dismissed: { label: "Dismissed", color: "var(--color-ink-subtle)" },
};

export type ResultRow = {
  key: string;
  href: string;
  title: string;
  subtitle: string;
  trailing?: string;
  dot?: string;
  dotLabel?: string;
};

export function useSearch() {
  const q = (useSearchParams().get("q") ?? "").trim();
  const { data, isPending, error } = useQuery({
    queryKey: ["search", q],
    queryFn: () => searchApi.run(q),
    enabled: q.length > 0,
  });

  const sections: { title: string; rows: ResultRow[] }[] = data
    ? [
        {
          title: "Booths",
          rows: data.booths.map((b) => ({
            key: `b${b.id}`,
            href: `/booths/${b.id}`,
            title: `Booth ${b.number} · ${b.village}`,
            subtitle: b.constituency,
            trailing: plural(b.people, "person", "people"),
          })),
        },
        {
          title: "People",
          rows: data.people.map((p) => ({
            key: `p${p.id}`,
            href: `/people/${p.id}`,
            title: p.name,
            subtitle: `${p.phone} · ${p.booths}`,
          })),
        },
        {
          title: "Issues",
          rows: data.issues.map((i) => ({
            key: `i${i.id}`,
            href: `/issues/${i.id}`,
            title: `#${i.id} · Booth ${i.booth_number}`,
            subtitle: `${i.text} · ${i.when}`,
            trailing: ISSUE_STATUS[i.status].label,
            dot: ISSUE_STATUS[i.status].color,
            dotLabel: ISSUE_STATUS[i.status].label,
          })),
        },
      ]
    : [];

  return {
    q,
    isLoading: q.length > 0 && isPending,
    error: error?.message ?? "",
    // sections with results first, so the answer is at the top on a phone
    sections: sections.toSorted((a, b) => Number(b.rows.length > 0) - Number(a.rows.length > 0)),
    nothingFound: !!data && sections.every((s) => s.rows.length === 0),
  };
}
