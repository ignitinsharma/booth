"use client";
import { CloudOff, Loader2, MapPinOff } from "lucide-react";
import { EmptyState } from "@/components/shared/EmptyState";
import { Button } from "@/components/ui/button";
import { ChoiceGroup } from "@/components/ui/choice-group";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import type { useIssueForm } from "../hooks/useIssueForm";

type Props = { form: ReturnType<typeof useIssueForm> };

export function IssueForm({ form }: Props) {
  const f = form.fields;
  if (form.noBooths) return <EmptyState icon={MapPinOff} title="No booths available" message="Ask an admin for access to a booth before reporting an issue." />;
  if (form.loadError) return <EmptyState icon={CloudOff} title="Couldn't load the form" message={form.loadError} action={<Button variant="outline" onClick={form.retry}>Try again</Button>} />;

  return (
    <form className="min-w-0" onSubmit={form.submit} noValidate aria-busy={form.isSaving}>
      <fieldset disabled={form.isSaving || form.isLoading} className="flex min-w-0 flex-col gap-5">
        <div className="flex flex-col gap-2">
          <Label htmlFor="issue-booth">Booth</Label>
          <Select items={form.boothItems} value={f.boothId} onValueChange={(v) => form.setBooth(v as string | null)}>
            <SelectTrigger id="issue-booth" className="w-full"><SelectValue /></SelectTrigger>
            <SelectContent>
              {form.boothItems.map((item) => <SelectItem key={item.value} value={item.value}>{item.label}</SelectItem>)}
            </SelectContent>
          </Select>
        </div>
        <div className="flex flex-col gap-2">
          <span className="text-sm font-medium text-text">What happened?</span>
          <ChoiceGroup label="Issue kind" items={form.kindItems} value={f.kind} onChange={form.setKind} wrap />
        </div>
        <div className="flex flex-col gap-2">
          <span className="text-sm font-medium text-text">Priority</span>
          <ChoiceGroup label="Priority" items={form.priorityItems} value={f.priority} onChange={form.setPriority} />
        </div>
        <div className="flex flex-col gap-2">
          <Label htmlFor="issue-text">Description</Label>
          <Textarea id="issue-text" value={f.text} onChange={(event) => form.setText(event.target.value)} placeholder="Tell us what happened at the booth" autoFocus />
        </div>
        <div className="flex flex-col-reverse items-stretch gap-3 sm:flex-row sm:items-center sm:justify-end">
          {form.saveError && <p role="alert" className="text-sm text-danger sm:mr-auto">{form.saveError}</p>}
          <Button type="button" variant="ghost" onClick={form.cancel}>Cancel</Button>
          <Button type="submit" disabled={!form.canSave || form.isLoading}>
            {form.isSaving && <Loader2 className="animate-spin" />}
            {form.isSaving ? "Reporting…" : "Report issue"}
          </Button>
        </div>
      </fieldset>
    </form>
  );
}
