const TTL_MS = 30_000;

type ActiveThread = { threadId: number; at: number };
type Presence = Record<string, ActiveThread>;

const keyFor = (userId: number) => `boothops:message-active:${userId}`;

function read(userId: number): Presence {
  if (typeof window === "undefined") return {};
  try {
    const raw = window.localStorage.getItem(keyFor(userId));
    if (!raw) return {};
    const parsed = JSON.parse(raw) as Presence;
    return parsed && typeof parsed === "object" ? parsed : {};
  } catch {
    return {};
  }
}

function write(userId: number, presence: Presence): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(keyFor(userId), JSON.stringify(presence));
  } catch {
    return;
  }
}

/** Publishes the thread this tab has open (or clears it when hidden), keyed by tab id. */
export function publishActiveThread(userId: number, tabId: string, threadId: number | null): void {
  const now = Date.now();
  const presence = read(userId);
  for (const [id, entry] of Object.entries(presence)) {
    if (now - entry.at > TTL_MS) delete presence[id];
  }

  if (threadId) presence[tabId] = { threadId, at: now };
  else delete presence[tabId];

  write(userId, presence);
}

/** True when another visible tab currently has this thread open. */
export function activeElsewhere(userId: number, tabId: string, threadId: number): boolean {
  const now = Date.now();
  return Object.entries(read(userId)).some(([id, entry]) =>
    id !== tabId && entry.threadId === threadId && now - entry.at <= TTL_MS);
}
