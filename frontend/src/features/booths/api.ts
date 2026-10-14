import { api } from "@/lib/api";
import type { Booth } from "./types";

export const boothsApi = {
  list: () => api.get<Booth[]>("/booths"),
};
