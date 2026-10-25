import { queryOptions } from "@tanstack/react-query";
import { messagesApi } from "./api";

export const messageDirectoryQuery = () => queryOptions({
  queryKey: ["message-directory"] as const,
  queryFn: messagesApi.directory,
  staleTime: 5 * 60 * 1000,
});
