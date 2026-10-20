"use client";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useMe } from "@/features/auth/hooks/useMe";
import { plural } from "@/lib/format";
import { ANNOUNCE_PRIORITY } from "@/lib/status";
import { announcementsApi } from "../api";

export function useAnnouncements() {
  const queryClient = useQueryClient();
  const { can } = useMe();
  const { data, isPending, error, refetch } = useQuery({ queryKey: ["announcements"], queryFn: announcementsApi.list });

  const remind = useMutation({
    mutationFn: announcementsApi.remind,
    onSuccess: () => Promise.all(["announcements", "message-threads"].map((key) => queryClient.invalidateQueries({ queryKey: [key] }))),
  });

  return {
    isLoading: isPending,
    error: error?.message ?? "",
    retry: () => refetch(),
    canAnnounce: can("announce"),
    remind: (id: number) => remind.mutate(id),
    remindingId: remind.isPending ? remind.variables : null,
    // the confirmation line stays on the card that was just reminded
    reminded: remind.isSuccess ? { id: remind.variables, count: remind.data.reminded } : null,
    remindError: remind.error?.message ?? "",
    announcements: (data ?? []).map((a) => {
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
