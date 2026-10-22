"use client";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { plural } from "@/lib/format";
import { useCloseRouteModal } from "@/components/shared/RouteModalNavigation";
import { announcementsApi } from "../api";
import type { Announcement, Audience } from "../types";

export const AUDIENCES: { value: Audience; label: string }[] = [
  { value: "everyone", label: "All my booths" },
  { value: "selected", label: "Selected booths" },
  { value: "contacts", label: "Booth contacts only" },
];

export const PRIORITIES: { value: Announcement["priority"]; label: string }[] = [
  { value: "normal", label: "Normal" },
  { value: "high", label: "Important" },
  { value: "urgent", label: "Urgent" },
];

export const ACK_OPTIONS: { value: "yes" | "no"; label: string }[] = [
  { value: "yes", label: "Yes" },
  { value: "no", label: "No" },
];

type Fields = { title: string; body: string; audience: Audience; selected: number[]; priority: Announcement["priority"]; ack: "yes" | "no" };

export function useNewAnnouncement() {
  const router = useRouter();
  const close = useCloseRouteModal("/announcements");
  const queryClient = useQueryClient();
  const { data, isPending, error, refetch } = useQuery({ queryKey: ["announce-booths"], queryFn: announcementsApi.booths });
  const [f, setF] = useState<Fields>({ title: "", body: "", audience: "everyone", selected: [], priority: "high", ack: "yes" });

  const booths = [...(data ?? [])].sort((a, b) => a.number - b.number);
  const selected = new Set(f.selected);

  const save = useMutation({
    mutationFn: () =>
      announcementsApi.publish({
        title: f.title,
        body: f.body,
        audience: f.audience,
        booth_ids: f.audience === "selected" ? booths.filter((b) => selected.has(b.id)).map((b) => b.id) : [],
        priority: f.priority,
        require_ack: f.ack === "yes",
      }),
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: ["announcements"] });
      router.push("/announcements");
    },
  });

  // any change clears an old error; functional updates so quick taps never drop each other
  const set = (fn: (f: Fields) => Partial<Fields>) => {
    if (save.isError) save.reset();
    setF((cur) => ({ ...cur, ...fn(cur) }));
  };

  const summary = {
    everyone: `Goes to ${plural(booths.length, "booth")}`,
    selected: selected.size ? `Goes to ${plural(selected.size, "booth")}` : "Choose one or more booths",
    contacts: `Goes to the contacts of ${plural(booths.length, "booth")}`,
  }[f.audience];
  const hasTarget = f.audience === "selected" ? selected.size > 0 : booths.length > 0;

  return {
    isLoading: isPending,
    loadError: error?.message ?? "",
    retry: () => refetch(),
    noBooths: !!data && data.length === 0,
    fields: f,
    setTitle: (title: string) => set(() => ({ title })),
    setBody: (body: string) => set(() => ({ body })),
    setAudience: (audience: Audience) => set(() => ({ audience })),
    setPriority: (priority: Announcement["priority"]) => set(() => ({ priority })),
    setAck: (ack: "yes" | "no") => set(() => ({ ack })),
    chipBooths: booths.map((b) => ({ ...b, selected: selected.has(b.id) })),
    toggleBooth: (id: number) => set((cur) => ({ selected: cur.selected.includes(id) ? cur.selected.filter((x) => x !== id) : [...cur.selected, id] })),
    selectAll: () => set(() => ({ selected: booths.map((b) => b.id) })),
    clearBooths: () => set(() => ({ selected: [] })),
    selectedSummary: selected.size ? `${selected.size} selected` : "none selected",
    summary,
    canSave: !save.isPending && hasTarget && f.title.trim() !== "" && f.body.trim() !== "",
    isSaving: save.isPending || save.isSuccess,
    saveError: save.error?.message ?? "",
    submit: (event: React.FormEvent) => {
      event.preventDefault();
      save.mutate();
    },
    cancel: close,
  };
}
