"use client";
import Link from "next/link";
import { Building2, CloudOff, ShieldAlert } from "lucide-react";
import { EmptyState } from "@/components/shared/EmptyState";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { useImportPage } from "../hooks/useImport";
import { ImportCard } from "./ImportCard";

/** The two import cards and their states — shared by the Import page and the Import modal. */
export function ImportBody() {
  const p = useImportPage();

  if (p.isForbidden) {
    return <EmptyState icon={ShieldAlert} title="Admins only" message="Ask an admin to import booths or people." />;
  }
  if (p.error) {
    return <EmptyState icon={CloudOff} title="Couldn't load constituencies" message={p.error} action={<Button variant="outline" onClick={p.retry}>Try again</Button>} />;
  }
  if (p.isLoading) {
    return (
      <div aria-busy aria-label="Loading import" className="grid grid-cols-1 items-start gap-4 lg:grid-cols-2">
        <Skeleton className="h-[30rem] rounded-lg" />
        <Skeleton className="h-[26rem] rounded-lg" />
      </div>
    );
  }
  if (p.constituencies.length === 0) {
    return (
      <EmptyState
        icon={Building2}
        title="Add a constituency first"
        message="Booths and people are imported into a constituency."
        action={<Button nativeButton={false} render={<Link href="/admin" />}>Go to Organisation</Button>}
      />
    );
  }
  return (
    <div className="grid grid-cols-1 items-start gap-4 lg:grid-cols-2">
      <ImportCard
        kind="booths"
        title="Booths file"
        constituencyLabel="Constituency"
        sample={["booth_number,village,polling_location,electors", "14,Rampura,Govt Primary School,1240"]}
        constituencies={p.constituencies}
      />
      <ImportCard
        kind="people"
        title="People file"
        constituencyLabel="Constituency (for booth numbers)"
        sample={["name,phone,booth_numbers", 'Harpreet Singh,9814000001,"14,15"']}
        note="A comma-separated booth list in one column creates every assignment at once. Existing phone numbers get the booths added."
        constituencies={p.constituencies}
      />
    </div>
  );
}
