"use client";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useParams, useRouter } from "next/navigation";
import { useState } from "react";
import { useMe } from "@/features/auth/hooks/useMe";
import { ApiError } from "@/lib/api";
import { toastManager } from "@/components/ui/ToastProvider";
import { messagesApi } from "@/features/messages/api";
import { TASK_STATUS } from "@/lib/status";
import { peopleApi } from "../api";

export function usePersonDetail() {
  const id = Number(useParams<{ id: string }>().id);
  const queryClient = useQueryClient();
  const router = useRouter();
  const { can } = useMe();
  const [tempPassword, setTempPassword] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);

  const { data: p, isPending, error, refetch } = useQuery({
    queryKey: ["person", id],
    queryFn: () => peopleApi.get(id),
    enabled: Number.isInteger(id),
  });

  // after any change, refresh this person and the lists that show the same data
  const refresh = () =>
    Promise.all(["person", "people", "booths", "booth", "dashboard"].map((key) => queryClient.invalidateQueries({ queryKey: [key] })));

  const action = useMutation({
    mutationFn: (run: () => Promise<unknown>) => run(),
    onSuccess: refresh,
  });

  const openMessage = useMutation({
    mutationFn: () => messagesApi.openDirect(id),
    onSuccess: ({ thread_id }) => router.push(`/messages?thread=${thread_id}`),
    onError: (error: Error) => toastManager.add({ title: "Couldn't open conversation", description: error.message, type: "error" }),
  });

  return {
    isLoading: isPending,
    notFound: !Number.isInteger(id) || (error instanceof ApiError && error.status === 404),
    error: error?.message ?? "",
    retry: () => refetch(),
    canManage: can("assign_people"),
    canToggleActive: !!p?.can_toggle_active,
    canMessage: can("send_message") && !!p?.is_active,
    openMessage: () => openMessage.mutate(),
    openingMessage: openMessage.isPending,
    busy: action.isPending,
    actionError: action.error?.message ?? "",
    person: p && {
      ...p,
      initials: p.name.split(" ").slice(0, 2).map((w) => w[0]).join("").toUpperCase(),
      subtitle: `${p.booths_label} · ${p.phone} · last seen ${p.last_seen}`,
      stats: { booths: p.booths.length, tasks: p.tasks.length, done: p.tasks_done, actions: p.feed.length },
      taskRows: p.tasks.map((t) => ({
        key: t.id,
        taskId: t.id,
        title: t.title,
        subtitle: `Booth ${t.booth_number} · Due ${t.due}`,
        trailing: TASK_STATUS[t.status].label,
        tone: TASK_STATUS[t.status].tone,
        dot: TASK_STATUS[t.status].color,
        dotLabel: TASK_STATUS[t.status].label,
      })),
    },
    removeBooth: (boothId: number) => action.mutate(() => peopleApi.removeBooth(id, boothId)),
    makeContact: (boothId: number) => action.mutate(() => peopleApi.makeContact(id, boothId)),
    toggleActive: () => action.mutate(() => peopleApi.toggleActive(id)),
    resetPassword: () =>
      action.mutate(async () => {
        const { password } = await peopleApi.resetPassword(id);
        setTempPassword(password);
      }),
    tempPassword,
    closeTempPassword: () => {
      setTempPassword(null);
      setCopied(false);
    },
    copied,
    copyTempPassword: async () => {
      if (!tempPassword) return;
      try {
        await navigator.clipboard.writeText(tempPassword);
        setCopied(true);
      } catch {
        // clipboard blocked: the password is still on screen to copy by hand
      }
    },
  };
}
