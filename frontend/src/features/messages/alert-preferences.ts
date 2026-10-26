"use client";

import { useStoredFlag } from "@/hooks/useStoredFlag";

export const SOUND_PREF = "boothops:message-sound";
export const NOTIFICATIONS_PREF = "boothops:message-notifications";

export function useAlertPreferences(userId?: number) {
  const scope = userId ? `:${userId}` : "";
  const [sound, toggleSound] = useStoredFlag(`${SOUND_PREF}${scope}`);
  const [notifications, toggleNotifications] = useStoredFlag(`${NOTIFICATIONS_PREF}${scope}`);
  return { sound, notifications, toggleSound, toggleNotifications };
}

const seenKey = (userId: number) => `boothops:message-alert-seen:${userId}`;

export function readSeen(userId: number): Record<string, string> {
  if (typeof window === "undefined") return {};
  try {
    const raw = window.localStorage.getItem(seenKey(userId));
    return raw ? (JSON.parse(raw) as Record<string, string>) : {};
  } catch {
    return {};
  }
}

export function writeSeen(userId: number, seen: Record<string, string>): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(seenKey(userId), JSON.stringify(seen));
  } catch {
    return;
  }
}

/** Claims a thread alert atomically so two open tabs cannot chime for the same message. */
export async function claimAlert(userId: number, threadId: number, lastAt: string): Promise<boolean> {
  if (typeof window === "undefined") return false;

  const claim = () => {
    const seen = readSeen(userId);
    if (seen[threadId] === lastAt) return false;
    seen[threadId] = lastAt;
    writeSeen(userId, seen);
    return true;
  };

  if (!navigator.locks) return claim();
  try {
    return await navigator.locks.request(`boothops-message-alert-${userId}`, claim);
  } catch {
    return claim();
  }
}
