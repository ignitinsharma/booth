"use client";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { ClipboardList, Flag, MapPin, MessageCircle, PenLine } from "lucide-react";
import { useState } from "react";
import { plural } from "@/lib/format";
import { ANNOUNCE_PRIORITY } from "@/lib/status";
import { fieldApi } from "../api";

export function useFieldHome() {
  const queryClient = useQueryClient();
  // undefined = whatever booth the session already has; a number switches to it
  const [switchTo, setSwitchTo] = useState<number | undefined>(undefined);
  const { data, isPending, isPlaceholderData, error, refetch } = useQuery({
    queryKey: ["field-home", switchTo ?? "current"],
    queryFn: () => fieldApi.home(switchTo),
    placeholderData: (prev) => prev,
  });

  const ack = useMutation({
    mutationFn: fieldApi.ack,
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ["field-home"] }),
  });

  const b = data?.booth;
  return {
    isLoading: isPending,
    isSwitching: isPlaceholderData,
    error: error?.message ?? "",
    retry: () => refetch(),
    hello: data ? `${data.greeting}, ${data.first_name}` : "",
    covers: data?.covers ? `You cover ${data.covers.toLowerCase()}` : "",
    noBooth: !!data && !b,

    boothItems: (data?.booths ?? []).map((x) => ({ value: String(x.id), label: `Booth ${x.number}` })),
    showSwitch: (data?.booths.length ?? 0) > 1,
    boothValue: b ? String(b.id) : "",
    setBooth: (v: string) => setSwitchTo(Number(v)),
    boothTitle: b ? `Booth ${b.number} · ${b.village}` : "",
    stats: data
      ? [
          { label: "Tasks pending", value: String(data.pending), tone: "" },
          { label: "Issues open", value: String(data.open_issues), tone: data.open_issues > 0 ? "text-data-red" : "" },
          { label: "Day streak", value: `${data.streak}d`, tone: data.streak > 0 ? "text-data-green" : "" },
        ]
      : [],

    announcements: (data?.announcements ?? []).map((a) => ({ ...a, chip: ANNOUNCE_PRIORITY[a.priority] })),
    acking: ack.isPending ? ack.variables : null,
    ackError: ack.error?.message ?? "",
    acknowledge: (id: number) => ack.mutate(id),

    tiles: data && b
      ? [
          { href: "/m/tasks", icon: ClipboardList, title: "My tasks", sub: `${plural(data.pending, "task")} pending at Booth ${b.number}`, tint: "bg-tint-sky" },
          { href: "/m/report", icon: Flag, title: "Report an issue", sub: "Tell your leader", tint: "bg-tint-peach" },
          { href: "/m/messages", icon: MessageCircle, title: "Messages", sub: data.unread ? `${data.unread} unread` : "No new messages", tint: "bg-tint-mint" },
          { href: "/m/booths", icon: MapPin, title: "My booths", sub: `${plural(data.booths.length, "booth")} assigned`, tint: "bg-surface-soft" },
          { href: "/m/daily", icon: PenLine, title: "Daily update", sub: data.updated_today ? "Done for today ✓" : "Due by 9:00 PM", tint: "bg-tint-lilac" },
        ]
      : [],
  };
}
