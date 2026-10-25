"use client";
import { useCallback, useEffect, useState } from "react";
import { Loader2, Plus, ShieldAlert } from "lucide-react";
import { EmptyState } from "@/components/shared/EmptyState";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { useModalStore } from "@/lib/modal-store";
import { useImportPage } from "../hooks/useImport";
import type { ImportKind } from "../types";
import { ImportCard } from "./ImportCard";

/** Two import cards; results and credentials stay visible after upload. */
export function ImportBody({ modalId, onBusyChange }: { modalId: number; onBusyChange: (state: { id: number; busy: boolean }) => void }) {
  const p = useImportPage();
  const close = useModalStore((state) => state.close);
  const [busy, setBusy] = useState({ booths: false, people: false });
  const setCardBusy = useCallback((kind: ImportKind, running: boolean) => {
    setBusy((current) => current[kind] === running ? current : { ...current, [kind]: running });
  }, []);
  useEffect(() => { onBusyChange({ id: modalId, busy: busy.booths || busy.people || p.isAddingConstituency }); }, [onBusyChange, modalId, busy.booths, busy.people, p.isAddingConstituency]);

  if (p.isForbidden) {
    return <EmptyState icon={ShieldAlert} title="Admins only" message="Ask an admin to import booths or people." />;
  }
  return (
    <div className="flex flex-col gap-4">
      {p.canAddConstituency && (
        <Card>
          <CardContent>
            <form onSubmit={p.addConstituency} className="flex flex-col gap-2">
              <Label htmlFor="import-new-constituency">Add constituency</Label>
              <div className="flex gap-2">
                <Input id="import-new-constituency" value={p.newConstituency} onChange={(event) => p.setNewConstituency(event.target.value)} placeholder="Constituency name" disabled={p.isAddingConstituency} />
                <Button type="submit" disabled={!p.newConstituency.trim() || p.isAddingConstituency}>
                  {p.isAddingConstituency ? <Loader2 className="animate-spin" /> : <Plus />}
                  Add
                </Button>
              </div>
              {p.addConstituencyError && <p role="alert" className="text-sm text-danger">{p.addConstituencyError}</p>}
            </form>
          </CardContent>
        </Card>
      )}
      <div className="grid grid-cols-1 items-start gap-4 lg:grid-cols-2">
        <ImportCard
          kind="booths"
          title="Booths file"
          constituencyLabel="Constituency"
          sample={["booth_number,village,polling_location,electors", "14,Rampura,Govt Primary School,1240"]}
          constituencies={p.constituencies}
          canAddConstituency={p.canAddConstituency}
          optionsLoading={p.isLoading}
          optionsError={p.error}
          onRetryOptions={p.retry}
          onBusyChange={setCardBusy}
        />
        <ImportCard
          kind="people"
          title="People file"
          constituencyLabel="Constituency (for booth numbers)"
          sample={["name,phone,booth_numbers", 'Harpreet Singh,9814000001,"14,15"']}
          note="A comma-separated booth list in one column creates every assignment at once. Existing phone numbers get the booths added."
          constituencies={p.constituencies}
          canAddConstituency={p.canAddConstituency}
          optionsLoading={p.isLoading}
          optionsError={p.error}
          onRetryOptions={p.retry}
          onBusyChange={setCardBusy}
        />
      </div>
      <div className="flex justify-end">
        <Button type="button" variant="ghost" disabled={busy.booths || busy.people || p.isAddingConstituency} onClick={() => close(modalId)}>Cancel</Button>
      </div>
    </div>
  );
}
