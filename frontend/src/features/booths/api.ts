import { api } from "@/lib/api";
import type { Booth, BoothDetail } from "./types";

export const boothsApi = {
  list: () => api.get<Booth[]>("/booths"),
  get: (id: number) => api.get<BoothDetail>(`/booths/${id}`),
};
