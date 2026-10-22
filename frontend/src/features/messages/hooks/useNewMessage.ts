"use client";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useRouter, useSearchParams } from "next/navigation";
import { useState } from "react";
import { useCloseRouteModal } from "@/components/shared/RouteModalNavigation";
import { plural } from "@/lib/format";
import { messagesApi } from "../api";
import type { Audience } from "../types";

export const AUDIENCES: { value: Audience; label: string }[] = [
  { value: "person", label: "One person" },
  { value: "booth", label: "Booth team" },
  { value: "several", label: "Several booths" },
  { value: "everyone", label: "Everyone" },
];

type Fields = { to: Audience; personId: string; boothId: string; selected: number[]; body: string };

export function useNewMessage() {
  const router = useRouter();
  const close = useCloseRouteModal("/messages");
  const queryClient = useQueryClient();
  const params = useSearchParams();
  const { data, isPending, error, refetch } = useQuery({ queryKey: ["message-options"], queryFn: messagesApi.newOptions });

  // Start from ?to= / ?person= / ?booth=; only the user's changes are kept in state.
  const [edits, setEdits] = useState<Partial<Fields>>({});
  const urlTo = AUDIENCES.find((a) => a.value === params.get("to"))?.value;
  const urlPerson = data?.people.find((p) => p.id === Number(params.get("person")));
  const urlBooth = data?.booths.find((b) => b.id === Number(params.get("booth")));
  const f: Fields = {
    to: urlTo ?? (urlPerson ? "person" : "booth"),
    personId: urlPerson ? String(urlPerson.id) : data?.people[0] ? String(data.people[0].id) : "",
    boothId: urlBooth ? String(urlBooth.id) : data?.booths[0] ? String(data.booths[0].id) : "",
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
    onSuccess: async ({ thread_id }) => {
      await Promise.all(["message-threads", "nav-counts", "dashboard"].map((key) => queryClient.invalidateQueries({ queryKey: [key] })));
      router.push(thread_id ? `/messages?thread=${thread_id}` : "/messages");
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
    canSend: !send.isPending && hasTarget && f.body.trim() !== "",
    isSending: send.isPending || send.isSuccess,
    sendError: send.error?.message ?? "",
    send: () => send.mutate(),
    submit: (event: React.FormEvent) => {
      event.preventDefault();
      if (f.to !== "everyone") send.mutate(); // everyone goes through a confirm dialog
    },
    cancel: close,
  };
}
