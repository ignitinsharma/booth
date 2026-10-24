"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useCallback, useMemo, useState } from "react";
import type { AssignOpenOptions } from "@/features/assign/store";
import { peopleApi } from "../api";
import type { AssignResult, Contact } from "../types";

const NEW = "new";

export const CONTACT_OPTIONS: { value: Contact; label: string }[] = [
  { value: "none", label: "No change" },
  { value: "first", label: "First selected booth" },
  { value: "all", label: "All selected booths" },
];

export function useAssignForm(options: AssignOpenOptions, onSaved: (result: AssignResult, name: string, phone: string) => void) {
  const queryClient = useQueryClient();
  const { data, isPending, error, refetch } = useQuery({ queryKey: ["assign-options"], queryFn: peopleApi.assignOptions });
  const [personId, setPersonId] = useState(options.initialPersonId ? String(options.initialPersonId) : NEW);
  const [selectionEdit, setSelectionEdit] = useState<Set<number> | null>(null);
  const [newName, setNewName] = useState("");
  const [newPhone, setNewPhone] = useState("");
  const [contact, setContact] = useState<Contact>("none");

  const person = data?.people.find((p) => String(p.id) === personId);
  const isNew = personId === NEW;
  const booths = data?.booths ?? [];
  const baseline = useMemo(() => new Set(person?.booth_ids ?? []), [person?.booth_ids]);
  const initialSelection = useMemo(() => {
    const ids = new Set(baseline);
    if (personId === (options.initialPersonId ? String(options.initialPersonId) : NEW)) {
      for (const id of options.initialBoothIds ?? []) ids.add(id);
    }
    return ids;
  }, [baseline, options.initialBoothIds, options.initialPersonId, personId]);
  const selected = selectionEdit ?? initialSelection;
  const chosen = booths.filter((b) => selected.has(b.id));
  const selectionChanged = selected.size !== baseline.size || [...selected].some((id) => !baseline.has(id));
  const isDirty = selectionChanged || contact !== "none" || newName !== "" || newPhone !== "";

  const save = useMutation({
    mutationFn: () => peopleApi.assign({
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
      onSaved(result, isNew ? newName.trim() : person?.name ?? "", newPhone.replace(/\D/g, "").slice(-10));
    },
  });

  const touch = () => { if (save.isError) save.reset(); };
  const hasSaveError = save.isError;
  const resetSave = save.reset;
  const updateSelected = useCallback((update: (current: Set<number>) => Set<number>) => {
    if (hasSaveError) resetSave();
    setSelectionEdit((current) => update(new Set(current ?? initialSelection)));
  }, [initialSelection, hasSaveError, resetSave]);

  const ownerNames = useMemo(() => {
    const owners = new Map<number, { id: number; name: string }[]>();
    for (const item of data?.people ?? []) {
      for (const id of item.booth_ids) owners.set(id, [...(owners.get(id) ?? []), { id: item.id, name: item.name }]);
    }
    return owners;
  }, [data?.people]);

  return {
    isLoading: isPending,
    loadError: error?.message ?? "",
    retry: () => refetch(),
    personItems: [
      { value: NEW, label: "+ New person" },
      ...(data?.people ?? []).map((p) => ({ value: String(p.id), label: `${p.name} (${p.phone})` })),
    ],
    personId,
    setPerson: (id: string | null) => {
      touch();
      setPersonId(id ?? NEW);
      const next = data?.people.find((p) => String(p.id) === id);
      setSelectionEdit(new Set([...(next?.booth_ids ?? []), ...(options.initialBoothIds ?? [])]));
    },
    person,
    isNew,
    newName,
    setNewName: (value: string) => { touch(); setNewName(value); },
    newPhone,
    setNewPhone: (value: string) => { touch(); setNewPhone(value); },
    booths,
    selected,
    baseline,
    ownerNames,
    toggleBooth: useCallback((id: number) => updateSelected((current) => {
      if (current.has(id)) current.delete(id);
      else current.add(id);
      return current;
    }), [updateSelected]),
    selectBooths: useCallback((ids: number[]) => updateSelected((current) => {
      for (const id of ids) current.add(id);
      return current;
    }), [updateSelected]),
    clearBooths: useCallback(() => updateSelected(() => new Set<number>()), [updateSelected]),
    selectedCount: chosen.length,
    contact,
    setContact: (value: Contact) => { touch(); setContact(value); },
    canSave: !save.isPending && selectionChanged && (isNew ? newName.trim() !== "" && newPhone.replace(/\D/g, "").length >= 10 : !!person),
    isSaving: save.isPending,
    isDirty,
    saveError: save.error?.message ?? "",
    submit: (event: React.FormEvent) => { event.preventDefault(); if (!save.isPending) save.mutate(); },
  };
}
