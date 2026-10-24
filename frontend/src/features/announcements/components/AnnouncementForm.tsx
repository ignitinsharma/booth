"use client";
import { Loader2, Megaphone } from "lucide-react";
import { BoothChipPicker } from "@/components/shared/BoothChipPicker";
import { BoothSelectionSkeleton } from "@/components/shared/SelectionSkeletons";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { ChoiceGroup } from "@/components/ui/choice-group";
import { Textarea } from "@/components/ui/textarea";
import { Skeleton } from "@/components/ui/skeleton";
import { ACK_OPTIONS, AUDIENCES, PRIORITIES, type useNewAnnouncement } from "../hooks/useNewAnnouncement";

type Props = { a: ReturnType<typeof useNewAnnouncement> };

/** New-announcement form; state lives in useNewAnnouncement. */
export function AnnouncementForm({ a }: Props) {
  const f = a.fields;

  return (
    <form onSubmit={a.submit} noValidate aria-busy={a.isSaving} className="min-w-0">
      <fieldset disabled={a.isSaving} className="flex min-w-0 flex-col gap-5">
        <div className="flex flex-col gap-2">
          <Label htmlFor="ann-title">Title</Label>
          <Input id="ann-title" maxLength={200} value={f.title} onChange={(e) => a.setTitle(e.target.value)} placeholder="Booth headcount due Saturday" autoFocus />
        </div>

        <div className="flex flex-col gap-2">
          <span className="text-sm font-medium text-text">Audience</span>
          <ChoiceGroup label="Audience" items={AUDIENCES} value={f.audience} onChange={a.setAudience} />
          {a.isLoading && f.audience !== "selected" && <div role="status" aria-label="Loading available booths" aria-busy="true"><Skeleton aria-hidden="true" className="h-3 w-36" /></div>}
          {a.loadError && <p role="alert" className="text-xs text-danger">Couldn&apos;t load booths. <Button type="button" variant="link" size="xs" onClick={a.retry}>Try again</Button></p>}
          {a.noBooths && <p className="text-xs text-text-subtle">No booths available. Ask an admin for access.</p>}
        </div>

        {f.audience === "selected" && a.isLoading && <BoothSelectionSkeleton />}
        {f.audience === "selected" && !a.isLoading && !a.loadError && (
          <BoothChipPicker
            booths={a.chipBooths}
            summary={a.selectedSummary}
            onToggle={a.toggleBooth}
            shortcuts={[
              { label: "Select all", onClick: a.selectAll },
              { label: "Clear", onClick: a.clearBooths },
            ]}
          />
        )}

        <div className="flex flex-col gap-2">
          <Label htmlFor="ann-body">Message</Label>
          <Textarea id="ann-body" value={f.body} onChange={(e) => a.setBody(e.target.value)} placeholder="Keep it short, this goes to a phone" />
        </div>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <div className="flex min-w-0 flex-col gap-2">
            <span className="text-sm font-medium text-text">Priority</span>
            <ChoiceGroup label="Priority" items={PRIORITIES} value={f.priority} onChange={a.setPriority} />
          </div>
          <div className="flex min-w-0 flex-col gap-2">
            <span className="text-sm font-medium text-text">Require acknowledgement</span>
            <ChoiceGroup label="Require acknowledgement" items={ACK_OPTIONS} value={f.ack} onChange={a.setAck} />
          </div>
        </div>

        <div className="flex flex-col-reverse items-stretch gap-3 sm:flex-row sm:items-center sm:justify-end">
          <p className="text-sm text-text-subtle sm:mr-auto">
            {a.saveError ? <span role="alert" className="text-danger">{a.saveError}</span> : a.summary}
          </p>
          <Button type="button" variant="ghost" onClick={a.cancel}>
            Cancel
          </Button>
          <Button type="submit" disabled={!a.canSave}>
            {a.isSaving ? <Loader2 className="animate-spin" /> : <Megaphone />}
            {a.isSaving ? "Publishing…" : "Publish"}
          </Button>
        </div>
      </fieldset>
    </form>
  );
}
