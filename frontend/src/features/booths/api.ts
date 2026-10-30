import { api } from "@/lib/api";
import type { Booth, BoothDetail, BoothPage } from "./types";

export const boothsApi = {
  list: () => api.get<Booth[]>("/booths"),
  page: (filter: string, q: string, after: string | null, signal?: AbortSignal) => {
    const params = new URLSearchParams({ filter, q, limit: "30" });
    if (after) params.set("after", after);
    return api.get<BoothPage>(`/booths/page?${params}`, { signal });
  },
  get: (id: number) => api.get<BoothDetail>(`/booths/${id}`),
};
