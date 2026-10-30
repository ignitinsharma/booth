/** Fetch wrapper for the FastAPI backend. Only feature `api.ts` files call this. */

export class ApiError extends Error {
  constructor(public status: number, message: string, public code?: string) {
    super(message);
  }
}

type Method = "GET" | "POST" | "PUT" | "PATCH" | "DELETE";

let csrf: string | null = null;

async function csrfToken(): Promise<string> {
  csrf ??= (await request<{ token: string }>("GET", "/csrf")).token;
  return csrf;
}

async function request<T>(
  method: Method, path: string, body?: unknown, retried = false, init?: RequestInit
): Promise<T> {
  const headers: Record<string, string> = {};
  // FastAPI rejects unsafe requests without the session's CSRF token (security.csrf_protect)
  if (method !== "GET") headers["X-CSRF-Token"] = await csrfToken();
  const isForm = body instanceof FormData;
  if (body !== undefined && !isForm) headers["Content-Type"] = "application/json";

  const res = await fetch(`/api/v1${path}`, {
    ...init,
    method,
    headers,
    credentials: "include",
    body: body === undefined ? undefined : isForm ? body : JSON.stringify(body),
  });
  // the session (and its CSRF token) expired: fetch a fresh token and try once more
  if (res.status === 403 && method !== "GET" && !retried) {
    csrf = null;
    return request<T>(method, path, body, true, init);
  }
  if (!res.ok) {
    const data: unknown = await res.json().catch(() => ({}));
    const detail = typeof data === "object" && data !== null && "detail" in data ? data.detail : null;
    const code = typeof detail === "object" && detail !== null && "code" in detail && typeof detail.code === "string"
      ? detail.code : undefined;
    const message = typeof detail === "string" ? detail
      : typeof detail === "object" && detail !== null && "message" in detail && typeof detail.message === "string"
        ? detail.message : res.statusText;
    if (code === "account_deactivated" && path !== "/auth/login") {
      window.dispatchEvent(new Event("boothops-account-deactivated"));
    }
    throw new ApiError(res.status, message, code);
  }
  return res.status === 204 ? (undefined as T) : res.json();
}

export const api = {
  get: <T>(path: string, init?: RequestInit) => request<T>("GET", path, undefined, false, init),
  post: <T>(path: string, body?: unknown) => request<T>("POST", path, body),
  patch: <T>(path: string, body?: unknown) => request<T>("PATCH", path, body),
  delete: <T>(path: string) => request<T>("DELETE", path),
};
