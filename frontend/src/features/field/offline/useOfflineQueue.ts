"use client";
import { useQueryClient } from "@tanstack/react-query";
import { useCallback, useEffect, useState, useSyncExternalStore } from "react";
import { useMe } from "@/features/auth/hooks/useMe";
import { clearRejected, flush, queued, rejected, sendOrQueue, subscribe } from "./queue";

const online = () => navigator.onLine;

/** Is the phone online? (true on the server so the first render matches) */
export function useOnline() {
  return useSyncExternalStore(subscribe, online, () => true);
}

// localStorage reads return new arrays; snapshot them as a string so React sees a stable value
function useStored<T>(read: () => T[]) {
  const json = useSyncExternalStore(subscribe, () => JSON.stringify(read()), () => "[]");
  return JSON.parse(json) as T[];
}

/** The signed-in field person's offline queue: what's waiting, what was refused, and how to send it. */
export function useOfflineQueue() {
  const { me } = useMe();
  const queryClient = useQueryClient();
  const uid = me?.id ?? 0;
  const items = useStored(() => (uid ? queued(uid) : []));
  const refused = useStored(() => (uid ? rejected(uid) : []));
  const isOnline = useOnline();
  const [sending, setSending] = useState(false);

  const sendNow = useCallback(async () => {
    if (!uid) return;
    setSending(true);
    const refusedBefore = rejected(uid).length;
    const sent = await flush(uid).finally(() => setSending(false));
    // what was sent changes tasks, home numbers, messages…
    if (sent || rejected(uid).length !== refusedBefore) await queryClient.invalidateQueries({ predicate: (q) => String(q.queryKey[0]).startsWith("field-") || String(q.queryKey[0]).startsWith("message") });
  }, [uid, queryClient]);

  return {
    isOnline,
    items,
    refused,
    sending,
    sendNow,
    clearRefused: () => uid && clearRejected(uid),
    sendOrQueue: <T,>(a: Parameters<typeof sendOrQueue>[1]) => sendOrQueue<T>(uid, a),
  };
}

/** Sends the queue when the app opens and whenever the signal comes back. Used once, in the field app frame. */
export function useAutoFlush() {
  const q = useOfflineQueue();
  const { isOnline, sendNow } = q;
  const waiting = q.items.length;
  useEffect(() => {
    if (isOnline && waiting) void sendNow();
  }, [isOnline, waiting, sendNow]);
  return q;
}
