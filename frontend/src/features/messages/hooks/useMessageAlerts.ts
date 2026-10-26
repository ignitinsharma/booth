"use client";

import { useEffect, useId, useRef } from "react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useQuery } from "@tanstack/react-query";
import { useMe } from "@/features/auth/hooks/useMe";
import { claimAlert, useAlertPreferences } from "../alert-preferences";
import { activeElsewhere, publishActiveThread } from "../alert-presence";
import { playChime, unlockChime } from "../alerts";
import { messageThreadsQuery } from "../message-options";
import type { ThreadSummary } from "../types";

type Known = { userId: number; unread: Map<number, number> };

function showNotification(
  thread: ThreadSummary, open: () => void, notifications: boolean, silent: boolean
): void {
  if (!notifications || typeof document === "undefined" || document.visibilityState !== "hidden") return;
  if (!("Notification" in window) || Notification.permission !== "granted") return;
  try {
    const note = new Notification(thread.title, {
      body: thread.last ?? "New message",
      tag: `message-${thread.id}`,
      icon: "/icon.svg",
      silent,
    });
    note.onclick = () => {
      window.focus();
      note.close();
      open();
    };
  } catch {
    return;
  }
}

export function useMessageAlerts(): void {
  const { me } = useMe();
  const pathname = usePathname();
  const router = useRouter();
  const params = useSearchParams();
  const { sound, notifications } = useAlertPreferences(me?.id);
  const threads = useQuery({ ...messageThreadsQuery(), enabled: !!me });
  const known = useRef<Known | null>(null);
  const tabId = useId();
  const activeThreadId = pathname === "/messages" || pathname === "/user/messages"
    ? Number(params.get("thread")) || null
    : null;

  useEffect(() => {
    if (!sound) return;
    const unlock = () => unlockChime();
    window.addEventListener("pointerdown", unlock, { once: true });
    window.addEventListener("keydown", unlock, { once: true });
    return () => {
      window.removeEventListener("pointerdown", unlock);
      window.removeEventListener("keydown", unlock);
    };
  }, [sound]);

  useEffect(() => {
    const userId = me?.id;
    if (!userId) return;

    const publish = () => {
      const visible = document.visibilityState === "visible";
      publishActiveThread(userId, tabId, visible ? activeThreadId : null);
    };
    const clear = () => publishActiveThread(userId, tabId, null);

    publish();
    document.addEventListener("visibilitychange", publish);
    window.addEventListener("pagehide", clear);
    const heartbeat = window.setInterval(publish, 10_000);
    return () => {
      document.removeEventListener("visibilitychange", publish);
      window.removeEventListener("pagehide", clear);
      window.clearInterval(heartbeat);
      clear();
    };
  }, [activeThreadId, me?.id, tabId]);

  useEffect(() => {
    const userId = me?.id;
    if (!userId || !threads.data || !threads.isSuccess || !threads.isFetchedAfterMount) return;
    if (typeof navigator !== "undefined" && !navigator.onLine) return;

    const data = threads.data;
    const previous = known.current;
    if (!previous || previous.userId !== userId) {
      known.current = { userId, unread: new Map(data.map((thread) => [thread.id, thread.unread])) };
      return;
    }

    const candidates: { thread: ThreadSummary; lastAt: string }[] = [];
    for (const thread of data) {
      const before = previous.unread.get(thread.id);
      const after = thread.unread;
      previous.unread.set(thread.id, after);

      if (!thread.last_at) continue;
      if (before === undefined) {
        if (after <= 0 || Date.now() - Date.parse(thread.last_at) > 120_000) continue;
      } else if (after <= before) {
        continue;
      }

      const viewingHere = activeThreadId === thread.id
        && typeof document !== "undefined" && document.visibilityState === "visible";
      if (viewingHere || activeElsewhere(userId, tabId, thread.id)) continue;
      candidates.push({ thread, lastAt: thread.last_at });
    }

    previous.unread = new Map(data.map((thread) => [thread.id, thread.unread]));
    if (!candidates.length) return;

    void (async () => {
      const claimed: ThreadSummary[] = [];
      for (const candidate of candidates) {
        if (await claimAlert(userId, candidate.thread.id, candidate.lastAt)) claimed.push(candidate.thread);
      }

      const alertThreads = claimed.filter((thread) => !activeElsewhere(userId, tabId, thread.id));
      if (!alertThreads.length) return;

      const base = pathname.startsWith("/user") ? "/user/messages" : "/messages";
      for (const thread of alertThreads) {
        showNotification(thread, () => router.push(`${base}?thread=${thread.id}`), notifications, sound);
      }
      if (sound) playChime();
    })();
  }, [activeThreadId, me?.id, notifications, pathname, router, sound, tabId, threads.data, threads.isFetchedAfterMount, threads.isSuccess]);
}
