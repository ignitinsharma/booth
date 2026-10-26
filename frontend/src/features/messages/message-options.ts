import { queryOptions } from "@tanstack/react-query";
import { messagesApi } from "./api";

export const messageThreadsQuery = () => queryOptions({
  queryKey: ["message-threads"] as const,
  queryFn: messagesApi.threads,
  refetchInterval: 15_000,
  refetchIntervalInBackground: true,
  staleTime: 10_000,
});

export const messageDirectoryQuery = () => queryOptions({
  queryKey: ["message-directory"] as const,
  queryFn: messagesApi.directory,
  staleTime: 5 * 60 * 1000,
});
