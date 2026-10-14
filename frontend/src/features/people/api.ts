import { api } from "@/lib/api";
import type { Person } from "./types";

export const peopleApi = {
  list: () => api.get<Person[]>("/people"),
};
