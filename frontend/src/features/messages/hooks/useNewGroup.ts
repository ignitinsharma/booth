"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { usePathname, useRouter } from "next/navigation";
import { useState } from "react";
import { toastManager } from "@/components/ui/ToastProvider";
import { useModalStore } from "@/lib/modal-store";
import { messagesApi } from "../api";
import { messageDirectoryQuery } from "../message-options";

export function useNewGroup(modalId: number) {
  const [name, setName] = useState("");
  const [search, setSearch] = useState("");
  const [selected, setSelected] = useState<number[]>([]);
  const [submitted, setSubmitted] = useState(false);
  const directory = useQuery(messageDirectoryQuery());
  const queryClient = useQueryClient();
  const close = useModalStore((state) => state.close);
  const router = useRouter();
  const pathname = usePathname();
  const people = directory.data?.people ?? [];
  const needle = search.trim().toLocaleLowerCase();
  const filtered = people.filter((person) => `${person.name} ${person.phone ?? ""} ${person.role}`.toLocaleLowerCase().includes(needle));
  const chosen = people.filter((person) => selected.includes(person.id));
  const validName = name.trim().length > 0 && name.trim().length <= 60;
  const validMembers = selected.length >= 2;

  const create = useMutation({
    mutationFn: () => messagesApi.createGroup(name.trim(), selected),
    onSuccess: ({ thread_id }) => {
      close(modalId);
      void queryClient.invalidateQueries({ queryKey: ["message-threads"] });
      router.replace(`${pathname}?thread=${thread_id}`, { scroll: false });
    },
    onError: (error: Error) => toastManager.add({ title: "Couldn't create group", description: error.message, type: "error" }),
  });

  const toggle = (id: number) => setSelected((current) => current.includes(id)
    ? current.filter((value) => value !== id) : [...current, id]);
  const submit = (event: React.FormEvent) => {
    event.preventDefault();
    setSubmitted(true);
    if (validName && validMembers && !create.isPending) create.mutate();
  };

  return {
    name, setName, search, setSearch, selected, chosen, filtered, toggle, submit,
    isLoading: directory.isPending, loadError: directory.error?.message ?? "",
    retry: () => directory.refetch(),
    isSaving: create.isPending, submitted,
    nameError: submitted && !validName ? "Enter a group name of up to 60 characters." : "",
    membersError: submitted && !validMembers ? "Choose at least 2 other members." : "",
    canSave: validName && validMembers && !directory.isPending && !directory.error && !create.isPending,
    cancel: () => close(modalId),
  };
}
