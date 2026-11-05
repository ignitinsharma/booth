"use client";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useParams } from "next/navigation";
import { useState } from "react";
import { useMe } from "@/features/auth/hooks/useMe";
import { ApiError } from "@/lib/api";
import { ISSUE_KIND, ISSUE_STATUS, PRIORITY } from "@/lib/status";
import { issuesApi } from "../api";

export function useIssueDetail(mode: "staff" | "field" = "staff") {
  const id = Number(useParams<{ id: string }>().id);
  const queryClient = useQueryClient();
  const { can } = useMe();
  const [question, setQuestion] = useState("");
  const [note, setNote] = useState("");
  const [askedThread, setAskedThread] = useState<number | null>(null);

  const { data: i, isPending, error, refetch } = useQuery({
    queryKey: ["issue", id],
    queryFn: () => issuesApi.get(id),
    enabled: Number.isInteger(id),
  });

  const refresh = () =>
    Promise.all(
      ["issue", "issues", "dashboard", "nav-counts", "booth", "booths", "field-badges", "field-home"].map((key) => queryClient.invalidateQueries({ queryKey: [key] }))
    );
  const action = useMutation({ mutationFn: (run: () => Promise<unknown>) => run(), onSuccess: refresh });
  const run = (fn: () => Promise<unknown>) => {
    if (action.isError) action.reset();
    action.mutate(fn);
  };
  const clearError = () => action.isError && action.reset();

  const isOpen = i?.status === "open" || i?.status === "ack";
  const reporterFirst = i?.reported_by?.split(" ")[0] ?? "the reporter";

  return {
    isLoading: isPending,
    notFound: !Number.isInteger(id) || (error instanceof ApiError && error.status === 404),
    error: error?.message ?? "",
    retry: () => refetch(),
    canResolve: can("resolve_issue"),
    canCreateTask: can("create_task"),
    busy: action.isPending,
    actionError: action.error?.message ?? "",
    issue: i && {
      ...i,
      isOpen,
      statusInfo: ISSUE_STATUS[i.status],
      priorityChip: PRIORITY[i.priority],
      kindLabel: ISSUE_KIND[i.kind] ?? "Other",
      reporterFirst,
      mapUrl: i.latitude !== null && i.longitude !== null ? `https://www.google.com/maps?q=${i.latitude},${i.longitude}` : null,
      closedLabel: i.status === "dismissed" ? "Dismissed" : "Resolved",
      details: [
        { label: "Booth", value: `Booth ${i.booth_number} · ${i.village}`, href: mode === "staff" ? `/booths/${i.booth_id}` : undefined },
        { label: "Reported", value: i.reported },
        { label: "Acknowledged", value: i.acknowledged },
        ...(mode === "staff" && i.follow_up_task ? [{ label: "Follow-up task", value: `#${i.follow_up_task.id} ${i.follow_up_task.title}`, taskId: i.follow_up_task.id }] : []),
        ...(mode === "staff" && i.blocking_task ? [{ label: "Blocking task", value: `#${i.blocking_task.id} ${i.blocking_task.title}`, taskId: i.blocking_task.id }] : []),
      ],
    },
    acknowledge: () => run(() => issuesApi.acknowledge(id)),
    reopen: () => run(() => issuesApi.reopen(id)),
    // ask the reporter
    question,
    setQuestion: (v: string) => {
      clearError();
      setAskedThread(null);
      setQuestion(v);
    },
    ask: (event: React.FormEvent) => {
      event.preventDefault();
      run(async () => {
        const { thread_id } = await issuesApi.ask(id, question);
        setAskedThread(thread_id);
        setQuestion("");
      });
    },
    askedThreadHref: askedThread ? `${mode === "field" ? "/user/messages" : "/messages"}?thread=${askedThread}` : null,
    // close
    note,
    setNote: (v: string) => {
      clearError();
      setNote(v);
    },
    canClose: note.trim() !== "" && !action.isPending,
    resolve: () =>
      run(async () => {
        await issuesApi.resolve(id, note);
        setNote("");
      }),
    dismiss: () =>
      run(async () => {
        await issuesApi.dismiss(id, note);
        setNote("");
      }),
  };
}
