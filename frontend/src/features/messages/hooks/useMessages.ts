"use client";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useEffect, useState } from "react";
import { useMe } from "@/features/auth/hooks/useMe";
import { toastManager } from "@/components/ui/ToastProvider";
import { useModalStore } from "@/lib/modal-store";
import { preloadModal } from "@/lib/modal-registry";
import { fieldActions } from "@/features/field/api";
import { useOfflineQueue } from "@/features/field/offline/useOfflineQueue";
import { messagesApi } from "../api";
import { messageDirectoryQuery } from "../message-options";
import type { InboxBooth, InboxGroup, InboxPerson } from "../types";
import { useConversation } from "./useConversation";

export function useMessages() {
  const router = useRouter();
  const pathname = usePathname();
  const params = useSearchParams();
  const { can, me } = useMe();
  const queryClient = useQueryClient();
  const openModal = useModalStore((state) => state.open);
  const offline = useOfflineQueue();
  const isField = me?.role === "field";
  const selectedId = Number(params.get("thread")) || null;
  const threads = useQuery({ queryKey: ["message-threads"], queryFn: messagesApi.threads, refetchInterval: 30_000 });
  const directory = useQuery(messageDirectoryQuery());
  const [managementMode, setManagementMode] = useState<"list" | "rename" | "add">("list");
  const [managementThreadId, setManagementThreadId] = useState<number | null>(null);
  const [groupName, setGroupName] = useState("");
  const [memberSearch, setMemberSearch] = useState("");
  const [selectedMembers, setSelectedMembers] = useState<number[]>([]);
  const [confirmMemberId, setConfirmMemberId] = useState<number | null>(null);
  const [confirmLeave, setConfirmLeave] = useState(false);
  const c = useConversation(
    selectedId,
    isField ? ["field-badges", "field-home"] : [],
    isField ? (threadId, body) => offline.sendOrQueue(fieldActions.reply(threadId, body)) : undefined,
  );
  const { dropQueued } = c;
  const waitingHere = isField && offline.items.some((item) => item.path === `/messages/threads/${selectedId}`);

  useEffect(() => {
    if (isField && !waitingHere) dropQueued();
  }, [isField, waitingHere, dropQueued]);

  const open = (id: number | null) => {
    c.clearPending();
    setManagementThreadId(id);
    setManagementMode("list");
    setSelectedMembers([]);
    setConfirmMemberId(null);
    setConfirmLeave(false);
    router.replace(id ? `${pathname}?thread=${id}` : pathname, { scroll: false });
  };

  const start = useMutation({
    mutationFn: (target: { kind: "person" | "booth"; id: number }) => target.kind === "person"
      ? messagesApi.openDirect(target.id) : messagesApi.openBooth(target.id),
    onSuccess: ({ thread_id }) => {
      open(thread_id);
      void queryClient.invalidateQueries({ queryKey: ["message-threads"] });
    },
    onError: (error: Error) => toastManager.add({ title: "Couldn't open conversation", description: error.message, type: "error" }),
  });

  const refreshGroup = (id: number) => {
    void queryClient.invalidateQueries({ queryKey: ["message-threads"] });
    void queryClient.invalidateQueries({ queryKey: ["message-thread", id] });
    void queryClient.invalidateQueries({ queryKey: ["message-directory"] });
  };
  const groupError = (error: Error) => toastManager.add({ title: "Couldn't update group", description: error.message, type: "error" });
  const rename = useMutation({
    mutationFn: ({ id, name }: { id: number; name: string }) => messagesApi.renameGroup(id, name),
    onSuccess: (_, { id }) => { refreshGroup(id); setManagementMode("list"); },
    onError: groupError,
  });
  const addMembers = useMutation({
    mutationFn: ({ id, ids }: { id: number; ids: number[] }) => messagesApi.addGroupMembers(id, ids),
    onSuccess: (_, { id }) => { refreshGroup(id); setSelectedMembers([]); setManagementMode("list"); },
    onError: groupError,
  });
  const removeMember = useMutation({
    mutationFn: ({ id, userId }: { id: number; userId: number }) => messagesApi.removeGroupMember(id, userId),
    onSuccess: (_, { id, userId }) => {
      refreshGroup(id);
      setConfirmMemberId(null);
      setConfirmLeave(false);
      if (userId === me?.id) {
        open(null);
        queryClient.removeQueries({ queryKey: ["message-thread", id] });
      }
    },
    onError: groupError,
  });
  const availableMembers = (directory.data?.people ?? []).filter((person) =>
    !c.thread?.members.some((member) => member.id === person.id));
  const needle = memberSearch.trim().toLocaleLowerCase();
  const filteredMembers = availableMembers.filter((person) =>
    `${person.name} ${person.phone ?? ""} ${person.role}`.toLocaleLowerCase().includes(needle));
  const managementCurrent = managementThreadId === selectedId;

  const list = threads.data ?? [];
  const selectedDirectPersonId = c.thread?.kind === "direct" && c.thread.id === selectedId
    ? c.thread.members.find((member) => member.id !== me?.id)?.id : undefined;
  const groups: InboxGroup[] = list.filter((t) => t.kind === "group" || (t.kind === "booth" && (isField || t.last_at !== null)))
    .map((t) => ({ ...t, selected: t.id === selectedId }));
  const people: InboxPerson[] = (directory.data?.people ?? []).map((person) => {
    const thread = list.find((t) => t.kind === "direct" && t.direct_person_id === person.id);
    return { ...person, thread, selected: thread?.id === selectedId || person.id === selectedDirectPersonId };
  }).sort((a, b) => {
    if (a.thread?.last_at && b.thread?.last_at) return b.thread.last_at.localeCompare(a.thread.last_at);
    if (a.thread?.last_at) return -1;
    if (b.thread?.last_at) return 1;
    return a.name.localeCompare(b.name);
  });
  const booths: InboxBooth[] = isField ? [] : (directory.data?.booths ?? [])
    .filter((booth) => !list.some((t) => t.kind === "booth" && t.booth_id === booth.id && t.last_at))
    .map((booth) => ({ ...booth, selected: c.thread?.booth_id === booth.id && c.thread.id === selectedId }));

  return {
    isField,
    canSend: can("send_message"),
    canStart: can("send_message"),
    currentUserId: me?.id,
    // list
    threadsLoading: threads.isPending || directory.isPending,
    threadsError: threads.error?.message ?? directory.error?.message ?? "",
    retryThreads: () => { void threads.refetch(); void directory.refetch(); },
    groups,
    people,
    booths,
    open,
    openPerson: (id: number) => start.mutate({ kind: "person", id }),
    openBooth: (id: number) => start.mutate({ kind: "booth", id }),
    opening: start.isPending,
    newGroup: (trigger: HTMLElement) => { preloadModal("newGroup"); openModal("newGroup", {}, trigger); },
    selectedId,
    management: {
      mode: managementCurrent ? managementMode : "list",
      name: groupName,
      setName: setGroupName,
      search: memberSearch,
      setSearch: setMemberSearch,
      selected: selectedMembers,
      chosen: availableMembers.filter((person) => selectedMembers.includes(person.id)),
      filtered: filteredMembers,
      directoryLoading: directory.isPending,
      directoryError: directory.error?.message ?? "",
      retryDirectory: () => void directory.refetch(),
      confirmMemberId: managementCurrent ? confirmMemberId : null,
      setConfirmMemberId: (id: number | null) => { setManagementThreadId(selectedId); setConfirmMemberId(id); },
      confirmLeave: managementCurrent && confirmLeave,
      setConfirmLeave: (value: boolean) => { setManagementThreadId(selectedId); setConfirmLeave(value); },
      busy: rename.isPending || addMembers.isPending || removeMember.isPending,
      beginRename: () => { setManagementThreadId(selectedId); setGroupName(c.thread?.name ?? ""); setManagementMode("rename"); },
      beginAdd: () => { setManagementThreadId(selectedId); setMemberSearch(""); setSelectedMembers([]); setManagementMode("add"); },
      cancel: () => setManagementMode("list"),
      toggle: (id: number) => setSelectedMembers((current) => current.includes(id)
        ? current.filter((value) => value !== id) : [...current, id]),
      saveName: () => { if (selectedId !== null && groupName.trim()) rename.mutate({ id: selectedId, name: groupName.trim() }); },
      saveMembers: () => { if (selectedId !== null && selectedMembers.length) addMembers.mutate({ id: selectedId, ids: selectedMembers }); },
      remove: (userId: number) => { if (selectedId !== null) removeMember.mutate({ id: selectedId, userId }); },
    },
    // conversation + composer
    ...c,
  };
}
