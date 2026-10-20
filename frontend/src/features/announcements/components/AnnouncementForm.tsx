"use client";
import { Loader2, MapPinOff, Megaphone } from "lucide-react";
import { EmptyCard } from "@/components/shared/EmptyCard";
import { BoothChipPicker } from "@/components/shared/BoothChipPicker";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { ChoiceGroup } from "@/components/ui/choice-group";
import { Skeleton } from "@/components/ui/skeleton";
import { Textarea } from "@/components/ui/textarea";
import { ACK_OPTIONS, AUDIENCES, PRIORITIES, type useNewAnnouncement } from "../hooks/useNewAnnouncement";

type Props = { a: ReturnType<typeof useNewAnnouncement> };

function AnnouncementFormSkeleton() {
  const block = (h: string, w = "w-full") => (
    <div className="flex flex-col gap-2">
      <Skeleton className="h-4 w-24 rounded-md" />
      <Skeleton className={`${h} ${w} rounded-md`} />
    </div>
  );
  return (
    <div aria-busy aria-label="Loading form" className="flex flex-col gap-5">
      {block("h-12")}
      {block("h-9", "max-w-md")}
      <div className="flex flex-col gap-2">
        <Skeleton className="h-4 w-24 rounded-md" />
        <Skeleton className="h-28 rounded-md" />
      </div>
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        {block("h-9")}
        {block("h-9", "w-40")}
      </div>
      <div className="flex justify-end gap-3">
        <Skeleton className="h-10 w-24 rounded-md" />
        <Skeleton className="h-10 w-28 rounded-md" />
      </div>
    </div>
  );
}

/** New-announcement form, shared by the /announcements/new page and the modal. JSX only; state lives in useNewAnnouncement. */
export function AnnouncementForm({ a }: Props) {
  const f = a.fields;

  if (a.loadError) {
    return (
      <div className="flex flex-col items-start gap-3 py-4">
        <p className="text-sm font-medium text-text">Couldn&apos;t load your booths</p>
        <p className="text-sm text-text-subtle">{a.loadError}</p>
        <Button variant="outline" onClick={a.retry}>
          Try again
        </Button>
      </div>
    );
  }
  if (a.isLoading) return <AnnouncementFormSkeleton />;
  if (a.noBooths) return <EmptyCard icon={MapPinOff}>You have no booths yet. Ask an admin to give you a constituency first.</EmptyCard>;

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
        </div>

        {f.audience === "selected" && (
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
