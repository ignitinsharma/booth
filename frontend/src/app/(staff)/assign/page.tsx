"use client";

import { Suspense, useEffect } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { useAssignStore } from "@/features/assign/store";

function readId(value: string | null) {
  if (!value || !/^\d+$/.test(value)) return undefined;
  const id = Number(value);
  return Number.isSafeInteger(id) && id > 0 ? id : undefined;
}

function AssignBookmark() {
  const router = useRouter();
  const params = useSearchParams();
  const personId = readId(params.get("person"));
  const boothId = readId(params.get("booth"));

  useEffect(() => {
    useAssignStore.getState().open({ initialPersonId: personId, initialBoothIds: boothId ? [boothId] : undefined });
    router.replace("/booths");
  }, [router, personId, boothId]);

  return null;
}

export default function AssignPage() {
  return <Suspense><AssignBookmark /></Suspense>;
}
