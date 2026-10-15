"use client";
import { useMe } from "@/features/auth";
import { plural } from "@/lib/format";
import { PHASES } from "../roadmap";

const TONE = {
  green: { edge: "border-t-data-green", dot: "bg-data-green" },
  orange: { edge: "border-t-data-orange", dot: "bg-data-orange" },
  grey: { edge: "border-t-ink-subtle", dot: "bg-ink-subtle" },
};

export function useRoadmap() {
  const { me } = useMe();
  return {
    isLoading: !me,
    isForbidden: !!me && me.role !== "admin",
    phases: PHASES.map((p) => ({ ...p, count: plural(p.items.length, "item"), ...TONE[p.tone] })),
  };
}
