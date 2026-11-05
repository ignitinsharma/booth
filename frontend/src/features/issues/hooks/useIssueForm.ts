"use client";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { toastManager } from "@/components/ui/ToastProvider";
import { ApiError } from "@/lib/api";
import { useModalStore } from "@/lib/modal-store";
import { issuesApi } from "../api";
import { issueOptionsQuery, type IssueContext } from "../issue-options";

type Fields = { boothId: string; kind: string; priority: string; text: string };

export function useIssueForm(context: IssueContext, modalId: number) {
  const close = useModalStore((s) => s.close);
  const queryClient = useQueryClient();
  const { data, isPending, error, refetch } = useQuery(issueOptionsQuery());
  const [edits, setEdits] = useState<Partial<Fields>>({});
  const preferred = data?.booths.find((b) => b.id === context.boothId || b.id === data.prefill.booth_id);
  const booth = preferred ?? data?.booths[0];
  const fields: Fields = {
    boothId: booth ? String(booth.id) : "",
    kind: data?.prefill.kind ?? "problem",
    priority: data?.prefill.priority ?? "normal",
    text: data?.prefill.text ?? "",
    ...edits,
  };

  const save = useMutation({
    mutationFn: () => issuesApi.create({
      booth_id: Number(fields.boothId), kind: fields.kind, priority: fields.priority, text: fields.text.trim(),
    }),
    onSuccess: () => {
      close(modalId);
      toastManager.add({ title: "Issue reported", type: "success" });
      for (const key of ["issues", "issue", "dashboard", "nav-counts", "booth", "booths", "field-home", "field-badges", "activity"]) {
        void queryClient.invalidateQueries({ queryKey: [key] });
      }
    },
  });

  const set = <K extends keyof Fields>(key: K, value: Fields[K]) => {
    if (save.isError) save.reset();
    setEdits((current) => ({ ...current, [key]: value }));
  };

  return {
    fields,
    boothItems: (data?.booths ?? []).map((b) => ({ value: String(b.id), label: `Booth ${b.number} · ${b.village}` })),
    kindItems: data?.kinds ?? [],
    priorityItems: data?.priorities ?? [],
    isLoading: isPending,
    noBooths: error instanceof ApiError && error.status === 404,
    loadError: error instanceof ApiError && error.status === 404 ? "" : error?.message ?? "",
    retry: () => refetch(),
    setBooth: (value: string | null) => set("boothId", value ?? ""),
    setKind: (value: string) => set("kind", value),
    setPriority: (value: string) => set("priority", value),
    setText: (value: string) => set("text", value),
    canSave: !save.isPending && fields.boothId !== "" && fields.text.trim() !== "",
    isSaving: save.isPending || save.isSuccess,
    saveError: save.error?.message ?? "",
    submit: (event: React.FormEvent) => { event.preventDefault(); save.mutate(); },
    cancel: () => close(modalId),
  };
}
