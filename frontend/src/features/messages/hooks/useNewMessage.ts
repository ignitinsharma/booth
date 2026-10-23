"use client";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { ApiError } from "@/lib/api";
import { useModalStore, type ModalProps } from "@/lib/modal-store";
import { plural } from "@/lib/format";
import { messageOptionsQuery } from "../message-options";
import { messagesApi } from "../api";
import type { Audience } from "../types";

export const AUDIENCES: { value: Audience; label: string }[] = [
  { value: "person", label: "One person" },
  { value: "booth", label: "Booth team" },
  { value: "several", label: "Several booths" },
  { value: "everyone", label: "Everyone" },
];

type Fields = { to: Audience; personId: string; boothId: string; selected: number[]; body: string };

export function useNewMessage(context: ModalProps["newMessage"], modalId: number) {
  const close = useModalStore((s) => s.close);
  const queryClient = useQueryClient();
  const { data, isPending, error, refetch } = useQuery(messageOptionsQuery());

  // Resolve typed prefill against the scoped server options; keep user edits when those arrive.
  const [edits, setEdits] = useState<Partial<Fields>>({});
  const initialPerson = data?.people.find((p) => p.id === context.personId);
  const initialBooth = data?.booths.find((b) => b.id === context.boothId);
  const f: Fields = {
    to: context.to ?? (context.personId ? "person" : "booth"),
    personId: context.personId ? (initialPerson ? String(initialPerson.id) : "") : data?.people[0] ? String(data.people[0].id) : "",
    boothId: context.boothId ? (initialBooth ? String(initialBooth.id) : "") : data?.booths[0] ? String(data.booths[0].id) : "",
    selected: [],
    body: "",
    ...edits,
  };
  const booths = data?.booths ?? [];
  const person = data?.people.find((p) => String(p.id) === f.personId);
  const booth = booths.find((b) => String(b.id) === f.boothId);
  const selected = new Set(f.selected);

  const summary = {
    person: person ? `Goes to ${person.name}` : "Choose a person",
    booth: booth ? `Goes to Booth ${booth.number} team (${plural(booth.people, "person", "people")})` : "Choose a booth",
    several: selected.size ? `Goes to ${plural(selected.size, "booth team")}` : "Choose one or more booths",
    everyone: `Goes to every booth team you oversee (${plural(booths.length, "booth")})`,
  }[f.to];
  const hasTarget = { person: !!person, booth: !!booth, several: selected.size > 0, everyone: booths.length > 0 }[f.to];

  const send = useMutation({
    mutationFn: () =>
      messagesApi.send({
        to: f.to,
        body: f.body,
        ...(f.to === "person" ? { person_id: Number(f.personId) } : {}),
        ...(f.to === "booth" ? { booth_ids: [Number(f.boothId)] } : {}),
        ...(f.to === "several" ? { booth_ids: booths.filter((b) => selected.has(b.id)).map((b) => b.id) } : {}),
      }),
    onSuccess: () => {
      close(modalId);
      for (const key of ["message-threads", "nav-counts", "dashboard"]) {
        void queryClient.invalidateQueries({ queryKey: [key] });
      }
    },
  });

  // any change clears an old error
  const set = (patch: Partial<Fields>) => {
    if (send.isError) send.reset();
    setEdits((e) => ({ ...e, ...patch }));
  };

  return {
    isLoading: isPending,
    loadError: error?.message ?? "",
    retry: () => refetch(),
    noTargets: !!data && booths.length === 0 && data.people.length === 0,
    fields: f,
    setTo: (to: Audience) => set({ to }),
    setPerson: (v: string | null) => set({ personId: v ?? "" }),
    setBooth: (v: string | null) => set({ boothId: v ?? "" }),
    setBody: (body: string) => set({ body }),
    personItems: (data?.people ?? []).map((p) => ({ value: String(p.id), label: `${p.name} · ${p.booths}` })),
    boothItems: booths.map((b) => ({ value: String(b.id), label: `Booth ${b.number} team · ${plural(b.people, "person", "people")}` })),
    chipBooths: booths.map((b) => ({ ...b, selected: selected.has(b.id) })),
    // computed from the latest state, so quick successive taps don't drop each other
    toggleBooth: (id: number) => {
      if (send.isError) send.reset();
      setEdits((e) => {
        const cur = e.selected ?? [];
        return { ...e, selected: cur.includes(id) ? cur.filter((x) => x !== id) : [...cur, id] };
      });
    },
    selectAll: () => set({ selected: booths.map((b) => b.id) }),
    clearBooths: () => set({ selected: [] }),
    selectedSummary: selected.size ? `${selected.size} selected` : "none selected",
    summary,
    isEveryone: f.to === "everyone",
    canSend: !send.isPending && !isPending && !error && hasTarget && f.body.trim() !== "",
    isSending: send.isPending,
    sendError: send.error instanceof ApiError && [400, 404, 409, 422].includes(send.error.status)
      ? `That recipient or booth may no longer be available. Check the selection and try again. ${send.error.message}`
      : send.error?.message ?? "",
    send: () => send.mutate(),
    submit: (event: React.FormEvent) => {
      event.preventDefault();
      if (f.to !== "everyone") send.mutate(); // everyone goes through a confirm dialog
    },
    cancel: () => close(modalId),
  };
}
