import { queryOptions } from "@tanstack/react-query";
import { adminApi } from "./api";

export const importOptionsQuery = () => queryOptions({
  queryKey: ["admin-users"] as const,
  queryFn: adminApi.users,
  staleTime: 5 * 60 * 1000,
});
