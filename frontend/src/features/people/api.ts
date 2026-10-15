import { api } from "@/lib/api";
import type { AssignInput, AssignOptions, AssignResult, Person, PersonDetail } from "./types";

export const peopleApi = {
  list: () => api.get<Person[]>("/people"),
  get: (id: number) => api.get<PersonDetail>(`/people/${id}`),
  removeBooth: (id: number, boothId: number) => api.post<void>(`/people/${id}/booths/${boothId}/remove`),
  makeContact: (id: number, boothId: number) => api.post<void>(`/people/${id}/booths/${boothId}/contact`),
  toggleActive: (id: number) => api.post<void>(`/people/${id}/active`),
  resetPassword: (id: number) => api.post<{ password: string }>(`/people/${id}/reset-password`),
  assignOptions: () => api.get<AssignOptions>("/assign/options"),
  assign: (body: AssignInput) => api.post<AssignResult>("/assign", body),
};
