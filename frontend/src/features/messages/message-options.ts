import { queryOptions } from "@tanstack/react-query";
import { messagesApi } from "./api";

export const messageOptionsQuery = () => queryOptions({
  queryKey: ["message-options"] as const,
  queryFn: messagesApi.newOptions,
  staleTime: 5 * 60 * 1000,
});
