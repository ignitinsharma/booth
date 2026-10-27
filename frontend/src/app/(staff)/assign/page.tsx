"use client";

import { Suspense, useEffect } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { useAssignStore } from "@/features/assign/store";
import { useMe } from "@/features/auth/hooks/useMe";

function readId(value: string | null) {
  if (!value || !/^\d+$/.test(value)) return undefined;
  const id = Number(value);
  return Number.isSafeInteger(id) && id > 0 ? id : undefined;
}

function AssignBookmark() {
  const router = useRouter();
  const { me } = useMe();
  const params = useSearchParams();
  const personId = readId(params.get("person"));
  const boothId = readId(params.get("booth"));

  useEffect(() => {
    if (!me) return;
    if (!me.permissions.includes("assign_people")) {
      router.replace(me.role === "field" ? "/user" : "/dashboard");
      return;
    }
    useAssignStore.getState().open({ initialPersonId: personId, initialBoothIds: boothId ? [boothId] : undefined });
    router.replace("/booths");
  }, [router, personId, boothId, me]);

  return null;
}

export default function AssignPage() {
  return <Suspense><AssignBookmark /></Suspense>;
}
