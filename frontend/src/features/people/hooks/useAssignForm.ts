"use client";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useRouter, useSearchParams } from "next/navigation";
import { useState } from "react";
import { peopleApi } from "../api";
import type { AssignResult, Contact } from "../types";

const NEW = "new";

export const CONTACT_OPTIONS: { value: Contact; label: string }[] = [
  { value: "none", label: "No change" },
  { value: "first", label: "First selected booth" },
  { value: "all", label: "All selected booths" },
];

export function useAssignForm() {
  const router = useRouter();
  const queryClient = useQueryClient();
  const params = useSearchParams();
  const { data, isPending, error, refetch } = useQuery({ queryKey: ["assign-options"], queryFn: peopleApi.assignOptions });

  // The starting point comes from ?person= / ?booth=; only the user's changes are kept in state.
  const urlPerson = data?.people.find((p) => p.id === Number(params.get("person")));
  const urlBooth = data?.booths.find((b) => b.id === Number(params.get("booth")));
  const [edits, setEdits] = useState<{ personId?: string; selected?: number[] }>({});
  const [newName, setNewName] = useState("");
  const [newPhone, setNewPhone] = useState("");
  const [contact, setContact] = useState<Contact>("none");
  const [created, setCreated] = useState<(AssignResult & { name: string; phone: string }) | null>(null);
  const [copied, setCopied] = useState(false);

  const personId = edits.personId ?? (urlPerson ? String(urlPerson.id) : NEW);
  const person = data?.people.find((p) => String(p.id) === personId);
  const selected = new Set(edits.selected ?? (urlPerson ? urlPerson.booth_ids : urlBooth ? [urlBooth.id] : []));
  const isNew = personId === NEW;
  const booths = data?.booths ?? [];
  const chosen = booths.filter((b) => selected.has(b.id)); // booth-number order, so "first" means the lowest number

  const save = useMutation({
    mutationFn: () =>
      peopleApi.assign({
        ...(isNew ? { new_name: newName, new_phone: newPhone } : { person_id: Number(personId) }),
        booth_ids: chosen.map((b) => b.id),
        contact,
      }),
    onSuccess: async (result) => {
      await Promise.all(
        ["assign-options", "people", "person", "booths", "booth", "dashboard"].map((key) =>
          queryClient.invalidateQueries({ queryKey: [key] })
        )
      );
      // the phone as stored: last 10 digits (routers/auth.normalise_phone)
      if (result.temp_password) setCreated({ ...result, name: newName.trim(), phone: newPhone.replace(/\D/g, "").slice(-10) });
      else router.push(`/people/${result.person_id}`);
    },
  });

  // an old error goes away as soon as the user changes anything
  const touch = () => save.isError && save.reset();
  const setSelected = (ids: number[]) => {
    touch();
    setEdits((e) => ({ ...e, personId, selected: ids }));
  };

  return {
    isLoading: isPending,
    loadError: error?.message ?? "",
    retry: () => refetch(),
    // an array, not an object: objects put number-like keys first, which would push "+ New person" to the end
    personItems: [
      { value: NEW, label: "+ New person" },
      ...(data?.people ?? []).map((p) => ({ value: String(p.id), label: `${p.name} (${p.phone})` })),
    ],
    personId,
    setPerson: (id: string | null) => {
      const next = data?.people.find((p) => String(p.id) === id);
      touch();
      setEdits({ personId: id ?? NEW, selected: next ? next.booth_ids : [] }); // preload their current booths
    },
    isNew,
    newName,
    setNewName: (v: string) => {
      touch();
      setNewName(v);
    },
    newPhone,
    setNewPhone: (v: string) => {
      touch();
      setNewPhone(v);
    },
    booths: booths.map((b) => ({ ...b, selected: selected.has(b.id) })),
    // computed from the latest state, so quick successive taps don't drop each other
    toggleBooth: (id: number) => {
      touch();
      setEdits((e) => {
        const cur = e.selected ?? [...selected];
        return { ...e, personId, selected: cur.includes(id) ? cur.filter((x) => x !== id) : [...cur, id] };
      });
    },
    selectUncovered: () => setSelected([...new Set([...selected, ...booths.filter((b) => !b.covered).map((b) => b.id)])]),
    clearBooths: () => setSelected([]),
    selectedSummary: chosen.length ? `${chosen.length} selected: ${chosen.map((b) => b.number).join(", ")}` : "none selected",
    contact,
    setContact: (c: Contact) => {
      touch();
      setContact(c);
    },
    canSave: !save.isPending && (!isNew || (newName.trim() !== "" && newPhone.replace(/\D/g, "").length >= 10)),
    isSaving: save.isPending || save.isSuccess,
    saveError: save.error?.message ?? "",
    submit: (event: React.FormEvent) => {
      event.preventDefault();
      save.mutate();
    },
    cancel: () => router.back(),
    heading: person ? `Edit booths for ${person.name}` : "Assign to booths",
    // one-time login for a newly created person
    created,
    copied,
    copyPassword: async () => {
      if (!created?.temp_password) return;
      try {
        await navigator.clipboard.writeText(created.temp_password);
        setCopied(true);
      } catch {
        // clipboard blocked: the password is still on screen
      }
    },
    finishCreated: () => created && router.push(`/people/${created.person_id}`),
  };
}
