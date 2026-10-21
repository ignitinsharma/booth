import { api } from "@/lib/api";
import type { Me } from "./types";

export const meKey = ["me"] as const;

export const authApi = {
  me: () => api.get<Me>("/me"),
  login: (identifier: string, password: string) => api.post<Me>("/auth/login", { identifier, password }),
  signup: (body: { name: string; phone: string; email: string; password: string; constituency: string }) =>
    api.post<Me>("/auth/signup", body),
  resetPassword: (body: { phone: string; new: string; confirm: string }) =>
    api.post<{ message: string }>("/auth/reset-password", body),
  logout: () => api.post<void>("/auth/logout"),
  changePassword: (body: { current: string; new: string; confirm: string }) =>
    api.post<void>("/account/password", body),
};
