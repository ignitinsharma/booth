/**
 * Offline queue for the field app: actions taken without signal are kept on the phone (localStorage, per user, so a
 * shared phone never sends someone else's work) and sent in order when the signal returns. Text only: photos and voice
 * notes need signal, like the old /m app.
 */
import { api, ApiError } from "@/lib/api";
import { fieldActions } from "../api";

export type QueuedBody = { json: unknown } | { form: [string, string][] };
export type QueuedItem = { id: string; label: string; path: string; body?: QueuedBody; at: number };
export type RejectedItem = QueuedItem & { reason: string };

const EVENT = "boothops-queue";
const key = (userId: number, kind: "queue" | "rejected") => `boothops-${kind}:${userId}`;

function read<T>(k: string): T[] {
  try {
    return JSON.parse(localStorage.getItem(k) ?? "[]") as T[];
  } catch {
    return [];
  }
}
function write(k: string, items: unknown[]) {
  try {
    localStorage.setItem(k, JSON.stringify(items));
  } catch {
    // storage full or blocked: nothing more we can do on this phone
  }
  window.dispatchEvent(new Event(EVENT));
}

export const queued = (userId: number) => read<QueuedItem>(key(userId, "queue"));
export const rejected = (userId: number) => read<RejectedItem>(key(userId, "rejected"));
export const clearRejected = (userId: number) => write(key(userId, "rejected"), []);

/** Interpret the latest unsent hold or resume using the same paths as the field actions. */
export function queuedTaskTransition(items: QueuedItem[], taskId: number): { state: "on_hold" | "progress" | null; reason: string; at: number | null } {
  const holdPath = fieldActions.holdTask(taskId, "").path;
  const resumePath = fieldActions.resumeTask(taskId).path;
  const latest = [...items].reverse().find((item) => item.path === holdPath || item.path === resumePath);
  if (!latest) return { state: null, reason: "", at: null };
  if (latest.path === resumePath) return { state: "progress", reason: "", at: null };
  const body = latest.body;
  const reason = body && "json" in body && body.json && typeof body.json === "object" &&
    "note" in body.json && typeof body.json.note === "string" ? body.json.note : "";
  return { state: "on_hold", reason, at: latest.at };
}

/** Re-render when the queue changes in this tab, another tab, or the connection changes. */
export function subscribe(onChange: () => void) {
  for (const e of [EVENT, "storage", "online", "offline"]) window.addEventListener(e, onChange);
  return () => {
    for (const e of [EVENT, "storage", "online", "offline"]) window.removeEventListener(e, onChange);
  };
}

/** Thrown when a photo or voice note is attached while offline: those can't wait on the phone. */
export class NeedsSignalError extends Error {
  constructor() {
    super("Photos and voice notes need signal. Remove them to save the rest on your phone, or try again with signal.");
  }
}

type Action = { label: string; path: string; json?: unknown; form?: FormData };

function toBody(a: Action): QueuedBody | undefined {
  if (a.form) {
    const fields: [string, string][] = [];
    for (const [k, v] of a.form.entries()) {
      if (typeof v !== "string") throw new NeedsSignalError();
      fields.push([k, v]);
    }
    return { form: fields };
  }
  return a.json === undefined ? undefined : { json: a.json };
}

function send(path: string, body?: QueuedBody) {
  if (!body) return api.post<unknown>(path);
  if ("json" in body) return api.post<unknown>(path, body.json);
  const form = new FormData();
  for (const [k, v] of body.form) form.append(k, v);
  return api.post<unknown>(path, form);
}

/** No response at all (no signal, server unreachable), as opposed to the server saying no. */
export const isNetworkError = (e: unknown) => !(e instanceof ApiError);

/**
 * Send now, or keep it on the phone when there is no signal. Resolves with `queued: true` when saved for later,
 * otherwise with the server's response. Errors from the server (ApiError) are rethrown as usual.
 */
export async function sendOrQueue<T>(userId: number, a: Action): Promise<{ queued: true } | { queued: false; data: T }> {
  const hasMedia = !!a.form && [...a.form.values()].some((v) => typeof v !== "string");
  if (navigator.onLine || hasMedia) {
    try {
      const data = a.form ? await api.post<T>(a.path, a.form) : await api.post<T>(a.path, a.json);
      return { queued: false, data };
    } catch (e) {
      if (!isNetworkError(e)) throw e;
    }
  }
  const item: QueuedItem = { id: `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`, label: a.label, path: a.path, body: toBody(a), at: Date.now() };
  write(key(userId, "queue"), [...queued(userId), item]);
  return { queued: true };
}

let flushing = false;
const blockedUsers = new Set<number>();

export function resetBlockedQueue(userId: number) {
  blockedUsers.delete(userId);
}

/**
 * Send waiting items in order. Rejected by the server (400/403/404/410: e.g. the task was reassigned or the upload expired) → moved to
 * the "couldn't send" list. No signal or a server error → stop and keep the rest for next time. Returns how many went.
 */
export async function flush(userId: number): Promise<number> {
  if (flushing || !navigator.onLine || blockedUsers.has(userId)) return 0;
  flushing = true;
  let sent = 0;
  try {
    for (const item of queued(userId)) {
      try {
        await send(item.path, item.body);
        sent += 1;
      } catch (e) {
        if (e instanceof ApiError && e.code === "account_deactivated") {
          blockedUsers.add(userId);
          break; // keep this and all later items for after reactivation
        } else if (item.path === "/m/daily" && e instanceof ApiError && e.status === 409 &&
            e.code === "already_submitted_by_you") {
          // A queued retry can arrive after the original submission succeeded.
          sent += 1;
        } else if (e instanceof ApiError && [400, 403, 404, 409, 410, 422].includes(e.status)) {
          write(key(userId, "rejected"), [...rejected(userId), { ...item, reason: e.message }]);
        } else {
          break; // no signal or the server is having trouble: try again later
        }
      }
      write(key(userId, "queue"), queued(userId).filter((x) => x.id !== item.id));
    }
  } finally {
    flushing = false;
  }
  return sent;
}
