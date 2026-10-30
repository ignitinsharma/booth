"use client";
import { Loader2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { ChoiceGroup } from "@/components/ui/choice-group";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { PRIORITY_OPTIONS, type useTaskForm } from "../hooks/useTaskForm";

type Props = { t: ReturnType<typeof useTaskForm> };

/** Create-task form; state lives in useTaskForm. */
export function TaskForm({ t }: Props) {
  const f = t.fields;

  return (
    <form className="min-w-0" onSubmit={t.submit} noValidate aria-busy={t.isSaving}>
      {/* locked while saving: nothing can change or be submitted twice */}
      <fieldset disabled={t.isSaving} className="flex min-w-0 flex-col gap-5">
        <div className="flex flex-col gap-2">
          <Label htmlFor="title">Task title</Label>
          <Input id="title" maxLength={200} value={f.title} onChange={(e) => t.setTitle(e.target.value)} placeholder="Verify household list" autoFocus />
        </div>

        {t.isAdmin && (
          <div className="flex flex-col gap-2">
            <span className="text-sm font-medium text-text">Assignment</span>
            <ChoiceGroup label="Assignment" items={[
              { value: "self", label: "Assign to me" },
              { value: "other", label: "Assign to someone else" },
            ]} value={t.assignmentMode} onChange={t.setAssignmentMode} wrap />
          </div>
        )}

        <div className={t.assignmentMode === "self" ? "flex flex-col gap-4" : "grid grid-cols-1 gap-4 sm:grid-cols-2"}>
          <div className="flex flex-col gap-2">
            <Label htmlFor="booth">Booth</Label>
            <Select items={t.boothItems} value={f.boothId} onValueChange={(v) => t.setBooth(v as string | null)} disabled={t.isSaving || t.isLoading || !!t.loadError}>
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
            {t.isLoading && <p className="text-xs text-text-subtle">Loading booths…</p>}
            {t.loadError && <p role="alert" className="text-xs text-danger">Couldn’t load booths. <Button type="button" variant="link" size="xs" onClick={t.retry}>Try again</Button></p>}
            {t.noBooths && <p className="text-xs text-text-subtle">No booths available. Ask an admin for access.</p>}
          </div>
          {t.assignmentMode !== "self" && <div className="flex flex-col gap-2">
            <Label htmlFor="assignee">Assign to</Label>
            <Select items={t.personItems} value={f.assigneeId} onValueChange={(v) => t.setAssignee(v as string | null)} disabled={t.isSaving || t.isLoading || !!t.loadError}>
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
            {t.isLoading && <p className="text-xs text-text-subtle">Loading assignees…</p>}
            {t.nobodyAtBooth && <p className="text-xs text-text-subtlest">Nobody is assigned to this booth yet.</p>}
          </div>}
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
          <Button type="submit" disabled={!t.canSave || t.isLoading || !!t.loadError}>
            {t.isSaving && <Loader2 className="animate-spin" />}
            {t.isSaving ? "Creating…" : "Create task"}
          </Button>
        </div>
      </fieldset>
    </form>
  );
}
