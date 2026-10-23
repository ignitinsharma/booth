import { fieldApi } from "./api";

export const dailyKey = (boothId?: number) => ["field-daily", boothId ?? "current"] as const;

export function dailyOptionsQuery(boothId?: number) {
  return {
    queryKey: dailyKey(boothId),
    queryFn: () => fieldApi.daily(boothId),
    staleTime: 5 * 60_000,
  };
}
