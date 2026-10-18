"use client";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { ClipboardList, Flag, MapPin, MessageCircle, PenLine } from "lucide-react";
import { plural } from "@/lib/format";
import { ANNOUNCE_PRIORITY } from "@/lib/status";
import { fieldActions, fieldApi } from "../api";
import { useOfflineQueue } from "../offline/useOfflineQueue";
import type { FieldHome } from "../types";
import { useBoothSwitch } from "./useBoothSwitch";

export function useFieldHome() {
  const queryClient = useQueryClient();
  const { data, isPending, error, refetch } = useQuery({ queryKey: ["field-home"], queryFn: () => fieldApi.home() });
  const booth = useBoothSwitch(data?.booths, data?.booth);

  const q = useOfflineQueue();
  const ack = useMutation({
    mutationFn: (id: number) => q.sendOrQueue(fieldActions.ack(id)),
    onSuccess: (res, id) => {
      if (!res.queued) return queryClient.invalidateQueries({ queryKey: ["field-home"] });
      // saved on the phone: take the card away now, the server hears about it when signal returns
      queryClient.setQueryData<FieldHome>(["field-home"], (old) => old && { ...old, announcements: old.announcements.filter((a) => a.id !== id) });
    },
  });

  const b = data?.booth;
  return {
    isLoading: isPending,
    isSwitching: booth.isSwitching,
    error: error?.message ?? "",
    retry: () => refetch(),
    hello: data ? `${data.greeting}, ${data.first_name}` : "",
    covers: data?.covers ? `You cover ${data.covers.toLowerCase()}` : "",
    noBooth: !!data && !b,

    booth,
    boothTitle: b ? `Booth ${b.number} · ${b.village}` : "",
    stats: data
      ? [
          { label: "Tasks pending", value: String(data.pending), tone: "" },
          { label: "Issues open", value: String(data.open_issues), tone: data.open_issues > 0 ? "text-danger" : "" },
          { label: "Day streak", value: `${data.streak}d`, tone: data.streak > 0 ? "text-success" : "" },
        ]
      : [],

    announcements: (data?.announcements ?? []).map((a) => ({ ...a, chip: ANNOUNCE_PRIORITY[a.priority] })),
    acking: ack.isPending ? ack.variables : null,
    ackError: ack.error?.message ?? "",
    acknowledge: (id: number) => ack.mutate(id),

    tiles: data && b
      ? [
          { href: "/user/tasks", icon: ClipboardList, title: "My tasks", sub: `${plural(data.pending, "task")} pending at Booth ${b.number}`, tint: "bg-info-subtle" },
          { href: "/user/report", icon: Flag, title: "Report an issue", sub: "Tell your leader", tint: "bg-warning-subtle" },
          { href: "/user/messages", icon: MessageCircle, title: "Messages", sub: data.unread ? `${data.unread} unread` : "No new messages", tint: "bg-success-subtle" },
          { href: "/user/booths", icon: MapPin, title: "My booths", sub: `${plural(data.booths.length, "booth")} assigned`, tint: "bg-neutral-subtle" },
          { href: "/user/daily", icon: PenLine, title: "Daily update", sub: data.updated_today ? "Done for today ✓" : "Due by 9:00 PM", tint: "bg-discovery-subtle" },
        ]
      : [],
  };
}
