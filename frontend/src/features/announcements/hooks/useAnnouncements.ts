"use client";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useSearchParams } from "next/navigation";
import { useReducedMotion } from "motion/react";
import { useCallback, useEffect, useState } from "react";
import { useMe } from "@/features/auth/hooks/useMe";
import { plural } from "@/lib/format";
import { ANNOUNCE_PRIORITY } from "@/lib/status";
import { announcementsApi } from "../api";
import type { Announcement } from "../types";

export function useAnnouncements() {
  const reducedMotion = useReducedMotion();
  const queryClient = useQueryClient();
  const { can } = useMe();
  const idParam = useSearchParams().get("id");
  const targetId = idParam && /^\d+$/.test(idParam) ? Number(idParam) : null;
  const [additional, setAdditional] = useState<Announcement[]>([]);
  const [highlightId, setHighlightId] = useState<number | null>(null);
  const { data, isPending, error, refetch } = useQuery({ queryKey: ["announcements"], queryFn: () => announcementsApi.list() });
  const clearHighlight = useCallback(() => setHighlightId(null), []);
  const clearLinkId = useCallback(() => {
    const url = new URL(window.location.href);
    url.searchParams.delete("id");
    window.history.replaceState(window.history.state, "", `${url.pathname}${url.search}${url.hash}`);
  }, []);

  useEffect(() => {
    if (!targetId || !Number.isSafeInteger(targetId) || !data) return;
    if (data.some((a) => a.id === targetId) || additional.some((a) => a.id === targetId)) {
      queueMicrotask(() => setHighlightId(targetId));
      return;
    }
    let cancelled = false;
    const find = async () => {
      let before = data.at(-1)?.id;
      for (let page = 0; page < 5 && before && before > targetId; page += 1) {
        let rows: Announcement[];
        try {
          rows = await announcementsApi.list(50, before);
        } catch {
          return; // the normal list remains usable
        }
        if (cancelled || rows.length === 0) return;
        if (rows.some((a) => a.id === targetId)) {
          setAdditional(rows);
          setHighlightId(targetId);
          return;
        }
        before = rows.at(-1)?.id;
        if (rows.length < 50) return;
      }
    };
    void find();
    return () => { cancelled = true; };
  }, [targetId, data, additional]);

  useEffect(() => {
    if (!highlightId) return;
    const row = document.getElementById(`announcement-${highlightId}`);
    if (!row) return;
    row.scrollIntoView({ behavior: reducedMotion ? "auto" : "smooth", block: "center" });
    clearLinkId();
    const timer = window.setTimeout(clearHighlight, 2500);
    return () => window.clearTimeout(timer);
  }, [highlightId, clearHighlight, clearLinkId, reducedMotion]);

  const remind = useMutation({
    mutationFn: announcementsApi.remind,
    onSuccess: () => Promise.all(["announcements", "message-threads"].map((key) => queryClient.invalidateQueries({ queryKey: [key] }))),
  });

  return {
    isLoading: isPending,
    error: error?.message ?? "",
    retry: () => refetch(),
    reducedMotion,
    highlightId,
    canAnnounce: can("announce"),
    remind: (id: number) => remind.mutate(id),
    remindingId: remind.isPending ? remind.variables : null,
    // the confirmation line stays on the card that was just reminded
    reminded: remind.isSuccess ? { id: remind.variables, count: remind.data.reminded } : null,
    remindError: remind.error?.message ?? "",
    announcements: [...(data ?? []), ...additional.filter((a) => !(data ?? []).some((first) => first.id === a.id))].map((a) => {
      const outstanding = Math.max(0, a.recipients - a.acknowledged);
      return {
        ...a,
        priorityChip: ANNOUNCE_PRIORITY[a.priority],
        meta: [a.audience, a.when, a.created_by].filter(Boolean).join(" · "),
        percent: a.recipients ? Math.round((100 * a.acknowledged) / a.recipients) : 0,
        progressText: a.require_ack
          ? `${a.acknowledged} / ${a.recipients} acknowledged`
          : `No acknowledgement needed · ${plural(a.recipients, "recipient")}`,
        allDone: a.require_ack && a.recipients > 0 && outstanding === 0,
        outstanding: a.require_ack ? outstanding : 0,
        remindLabel: `Remind ${plural(outstanding, "person", "people")}`,
      };
    }),
  };
}
