import { QueryClient } from "@tanstack/react-query";
import { ApiError } from "@/lib/api";

export function makeQueryClient() {
  return new QueryClient({
    defaultOptions: {
      queries: {
        staleTime: 30_000,
        // retrying won't fix auth or permission errors
        retry: (count, error) => !(error instanceof ApiError && error.status < 500) && count < 2,
        // without signal, still ask: the field app's service worker answers from the copy saved on the phone
        networkMode: "offlineFirst",
      },
      // don't pause actions offline: field actions go to the offline queue (features/field/offline) instead
      mutations: { networkMode: "always" },
    },
  });
}
