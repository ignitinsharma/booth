import { api } from "@/lib/api";
import type { SearchResults } from "./types";

/** Same shape the server uses: trimmed, single-spaced, capped. */
export const normalizeQuery = (q: string) => q.trim().replace(/\s+/g, " ").slice(0, 200);

export const searchApi = {
  run: (q: string, signal?: AbortSignal) =>
    api.get<SearchResults>(`/search?q=${encodeURIComponent(q)}`, signal ? { signal } : undefined),
};
