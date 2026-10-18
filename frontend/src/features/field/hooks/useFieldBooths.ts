"use client";
import { useQuery } from "@tanstack/react-query";
import { useRouter } from "next/navigation";
import { fieldApi } from "../api";
import { useBoothSwitch } from "./useBoothSwitch";

export function useFieldBooths() {
  const router = useRouter();
  const { data, isPending, error, refetch } = useQuery({ queryKey: ["field-booths"], queryFn: fieldApi.booths });
  const booth = useBoothSwitch(data?.booths, data?.booth);
  const current = data?.booth?.id;

  return {
    isLoading: isPending,
    error: error?.message ?? "",
    retry: () => refetch(),
    noBooth: !!data && data.booths.length === 0,
    switchingTo: booth.isSwitching ? Number(booth.value) : null,
    switchError: booth.error,
    booths: (data?.booths ?? []).map((b) => {
      const percent = b.total ? Math.round((100 * b.done) / b.total) : 0;
      return {
        id: b.id,
        title: `Booth ${b.number}`,
        meta: [b.village, `${b.electors} electors`, b.polling_location].filter(Boolean).join(" · "),
        progress: `${b.done} of ${b.total} tasks done`,
        percent,
        tone: percent > 60 ? ("green" as const) : ("orange" as const),
        selected: b.id === current,
      };
    }),
    // like the old app: switching takes you home, now on that booth
    switchTo: (id: number) => booth.switchTo(String(id), () => router.push("/user")),
  };
}
