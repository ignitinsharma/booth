import { queryOptions } from "@tanstack/react-query";
import { adminApi } from "./api";

export const importOptionsQuery = () => queryOptions({
  queryKey: ["admin-org"] as const,
  queryFn: adminApi.org,
  staleTime: 5 * 60 * 1000,
});
