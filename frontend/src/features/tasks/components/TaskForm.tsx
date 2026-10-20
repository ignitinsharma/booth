"use client";
import { Loader2, MapPinOff } from "lucide-react";
import { EmptyCard } from "@/components/shared/EmptyCard";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { ChoiceGroup } from "@/components/ui/choice-group";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Skeleton } from "@/components/ui/skeleton";
import { Textarea } from "@/components/ui/textarea";
import { PRIORITY_OPTIONS, type useTaskForm } from "../hooks/useTaskForm";

type Props = { t: ReturnType<typeof useTaskForm> };

/** Placeholder in the exact shape of the form, so nothing jumps when the data arrives. */
function TaskFormSkeleton() {
  const field = (w = "w-full") => (
    <div className="flex flex-col gap-2">
      <Skeleton className="h-4 w-24 rounded-md" />
      <Skeleton className={`h-12 rounded-md ${w}`} />
    </div>
  );
  return (
    <div aria-busy aria-label="Loading form" className="flex flex-col gap-5">
      {field()}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        {field()}
        {field()}
      </div>
      {field("w-64")}
      <div className="grid grid-cols-2 gap-4">
        {field()}
        {field()}
      </div>
      <div className="flex flex-col gap-2">
        <Skeleton className="h-4 w-24 rounded-md" />
        <Skeleton className="h-28 rounded-md" />
      </div>
      <div className="flex justify-end gap-3">
        <Skeleton className="h-10 w-24 rounded-md" />
        <Skeleton className="h-10 w-32 rounded-md" />
      </div>
    </div>
  );
}

/** The create-task form, shared by the /tasks/new page and the modal. JSX only; state lives in useTaskForm. */
export function TaskForm({ t }: Props) {
  const f = t.fields;

  if (t.loadError) {
    return (
      <div className="flex flex-col items-start gap-3 py-4">
        <p className="text-sm font-medium text-text">Couldn&apos;t load your booths</p>
        <p className="text-sm text-text-subtle">{t.loadError}</p>
        <Button variant="outline" onClick={t.retry}>
          Try again
        </Button>
      </div>
    );
  }
  if (t.isLoading) return <TaskFormSkeleton />;
  if (t.noBooths) return <EmptyCard icon={MapPinOff}>You have no booths yet. Ask an admin to give you a constituency first.</EmptyCard>;

  return (
    <form className="min-w-0" onSubmit={t.submit} noValidate aria-busy={t.isSaving}>
      {/* locked while saving: nothing can change or be submitted twice */}
      <fieldset disabled={t.isSaving} className="flex min-w-0 flex-col gap-5">
        <div className="flex flex-col gap-2">
          <Label htmlFor="title">Task title</Label>
          <Input id="title" maxLength={200} value={f.title} onChange={(e) => t.setTitle(e.target.value)} placeholder="Verify household list" autoFocus />
        </div>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <div className="flex flex-col gap-2">
            <Label htmlFor="booth">Booth</Label>
            <Select items={t.boothItems} value={f.boothId} onValueChange={(v) => t.setBooth(v as string | null)} disabled={t.isSaving}>
              <SelectTrigger id="booth" className="w-full">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {t.boothItems.map((o) => (
                  <SelectItem key={o.value} value={o.value}>
                    {o.label}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          <div className="flex flex-col gap-2">
            <Label htmlFor="assignee">Assign to</Label>
            <Select items={t.personItems} value={f.assigneeId} onValueChange={(v) => t.setAssignee(v as string | null)} disabled={t.isSaving}>
              <SelectTrigger id="assignee" className="w-full">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {t.personItems.map((o) => (
                  <SelectItem key={o.value} value={o.value}>
                    {o.label}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            {t.nobodyAtBooth && <p className="text-xs text-text-subtlest">Nobody is assigned to this booth yet.</p>}
          </div>
        </div>

        <div className="flex flex-col gap-2">
          <span className="text-sm font-medium text-text">Priority</span>
          <ChoiceGroup label="Priority" items={PRIORITY_OPTIONS} value={f.priority} onChange={t.setPriority} />
        </div>

        <div className="grid grid-cols-2 gap-4">
          <div className="flex flex-col gap-2">
            <Label htmlFor="due-date">Due date</Label>
            <Input id="due-date" type="date" value={f.dueDate} onChange={(e) => t.setDueDate(e.target.value)} />
          </div>
          <div className="flex flex-col gap-2">
            <Label htmlFor="due-time">Due time</Label>
            <Input id="due-time" type="time" value={f.dueTime} onChange={(e) => t.setDueTime(e.target.value)} />
          </div>
        </div>

        <div className="flex flex-col gap-2">
          <Label htmlFor="instructions">Instructions</Label>
          <Textarea id="instructions" value={f.instructions} onChange={(e) => t.setInstructions(e.target.value)} placeholder="What exactly should they do?" />
        </div>

        <div className="flex flex-col-reverse items-stretch gap-3 sm:flex-row sm:items-center sm:justify-end">
          {t.saveError && <p role="alert" className="text-sm text-danger sm:mr-auto">{t.saveError}</p>}
          <Button type="button" variant="ghost" onClick={t.cancel}>
            Cancel
          </Button>
          <Button type="submit" disabled={!t.canSave}>
            {t.isSaving && <Loader2 className="animate-spin" />}
            {t.isSaving ? "Creating…" : "Create task"}
          </Button>
        </div>
      </fieldset>
    </form>
  );
}
