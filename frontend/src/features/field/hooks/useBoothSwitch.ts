"use client";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { fieldApi } from "../api";
import type { FieldBooth } from "../types";

// every query that depends on the current booth; switching on one page refreshes them all
const BOOTH_QUERIES = ["field-home", "field-tasks", "field-booths", "field-report-options", "field-daily"];

/** The booth pills shown on field pages when someone covers more than one booth. */
export function useBoothSwitch(booths: FieldBooth[] | undefined, current: FieldBooth | null | undefined) {
  const queryClient = useQueryClient();
  const change = useMutation({
    // any field GET with ?booth= makes it the current booth (stored in the session, like the old /m app)
    mutationFn: (id: number) => fieldApi.home(id),
    onSuccess: (home) => {
      queryClient.setQueryData(["field-home"], home);
      return Promise.all(BOOTH_QUERIES.filter((k) => k !== "field-home").map((k) => queryClient.invalidateQueries({ queryKey: [k] })));
    },
  });
  return {
    show: (booths?.length ?? 0) > 1,
    items: (booths ?? []).map((b) => ({ value: String(b.id), label: `Booth ${b.number}` })),
    // show the tapped booth straight away while the switch is saved
    value: change.isPending ? String(change.variables) : current ? String(current.id) : "",
    isSwitching: change.isPending,
    error: change.error?.message ?? "",
    switchTo: (v: string, then?: () => void) => change.mutate(Number(v), { onSuccess: then }),
  };
}
