"use client";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { plural } from "@/lib/format";
import { ApiError } from "@/lib/api";
import { toastManager } from "@/components/ui/toast";
import { useModalStore } from "@/lib/modal-store";
import { announcementBoothsQuery } from "../announcement-options";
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

export function useNewAnnouncement(modalId: number) {
  const close = useModalStore((s) => s.close);
  const queryClient = useQueryClient();
  const { data, isPending, error, refetch } = useQuery(announcementBoothsQuery());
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
    onSuccess: () => {
      close(modalId);
      toastManager.add({
        title: "Announcement published",
        description: "Your announcement is now live for the selected audience.",
        type: "success",
      });
      void queryClient.invalidateQueries({ queryKey: ["announcements"] });
      void queryClient.invalidateQueries({ queryKey: ["field-announcements"] });
      void queryClient.invalidateQueries({ queryKey: ["field-badges"] });
    },
  });

  // any change clears an old error; functional updates so quick taps never drop each other
  const set = (fn: (f: Fields) => Partial<Fields>) => {
    if (save.isError) save.reset();
    setF((cur) => ({ ...cur, ...fn(cur) }));
  };

  const summary = {
    everyone: `Targets ${plural(booths.length, "booth")}`,
    selected: selected.size ? `Targets ${plural(selected.size, "booth")}` : "Choose one or more booths",
    contacts: `Targets contacts at ${plural(booths.length, "booth")}`,
  }[f.audience];
  const hasTarget = f.audience === "selected" ? selected.size > 0 : booths.length > 0;
  const canSave = !save.isPending && !isPending && !error && hasTarget && f.title.trim() !== "" && f.body.trim() !== "";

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
    canSave,
    isSaving: save.isPending,
    saveError: save.error instanceof ApiError && [400, 404, 409, 422].includes(save.error.status)
      ? `The selected audience or booth may have changed. Check the audience and try again. ${save.error.message}`
      : save.error?.message ?? "",
    submit: (event: React.FormEvent) => {
      event.preventDefault();
      if (!canSave) return;
      save.mutate();
    },
    cancel: () => close(modalId),
  };
}
