import { api } from "@/lib/api";
import type { SearchResults } from "./types";

export const searchApi = {
  run: (q: string) => api.get<SearchResults>(`/search?q=${encodeURIComponent(q)}`),
};
