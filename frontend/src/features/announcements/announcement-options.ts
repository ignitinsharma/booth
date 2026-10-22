import { queryOptions } from "@tanstack/react-query";
import { announcementsApi } from "./api";

export const announcementBoothsQuery = () => queryOptions({
  queryKey: ["announce-booths"] as const,
  queryFn: announcementsApi.booths,
  staleTime: 5 * 60 * 1000,
});
