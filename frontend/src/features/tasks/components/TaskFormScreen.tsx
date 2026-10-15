"use client";
import Link from "next/link";
import { CloudOff, MapPinOff } from "lucide-react";
import { PageHeader } from "@/components/layout/PageHeader";
import { EmptyState } from "@/components/shared/EmptyState";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { PillTabs } from "@/components/ui/pill-tabs";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Skeleton } from "@/components/ui/skeleton";
import { Textarea } from "@/components/ui/textarea";
import { PRIORITY_OPTIONS, useTaskForm } from "../hooks/useTaskForm";

export function TaskFormScreen() {
  const t = useTaskForm();
  const f = t.fields;

  if (t.loadError) {
    return (
      <EmptyState
        icon={CloudOff}
        title="Couldn't load your booths"
        message={t.loadError}
        action={<Button variant="outline" onClick={t.retry}>Try again</Button>}
      />
    );
  }

  return (
    <div className="flex flex-col gap-6">
      <PageHeader
        eyebrow={t.isFollowUp ? "Follow-up for a reported issue" : "Assigned work shows on their phone immediately"}
        title="Create task"
      />

      {t.isLoading ? (
        <Skeleton aria-busy aria-label="Loading" className="h-96 max-w-2xl rounded-card" />
      ) : t.noBooths ? (
        <EmptyState icon={MapPinOff} title="No booths yet" message="Ask an admin to give you a constituency first." />
      ) : (
        <Card className="max-w-2xl px-6">
          <form onSubmit={t.submit} className="flex flex-col gap-5" noValidate>
            <div className="flex flex-col gap-2">
              <Label htmlFor="title">Task title</Label>
              <Input id="title" maxLength={200} value={f.title} onChange={(e) => t.setTitle(e.target.value)} placeholder="Verify household list" />
            </div>

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div className="flex flex-col gap-2">
                <Label htmlFor="booth">Booth</Label>
                <Select items={t.boothItems} value={f.boothId} onValueChange={(v) => t.setBooth(v as string | null)}>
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
                <Select items={t.personItems} value={f.assigneeId} onValueChange={(v) => t.setAssignee(v as string | null)}>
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
                {t.nobodyAtBooth && <p className="text-xs text-ink-subtle">Nobody is assigned to this booth yet.</p>}
              </div>
            </div>

            <div className="flex flex-col gap-2">
              <span className="text-sm font-medium text-ink">Priority</span>
              <PillTabs label="Priority" items={PRIORITY_OPTIONS} value={f.priority} onChange={t.setPriority} />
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
              <Textarea
                id="instructions"
                value={f.instructions}
                onChange={(e) => t.setInstructions(e.target.value)}
                placeholder="What exactly should they do?"
              />
            </div>

            <div className="flex flex-col-reverse items-stretch gap-3 sm:flex-row sm:items-center sm:justify-end">
              {t.saveError && <p role="alert" className="text-sm text-data-red sm:mr-auto">{t.saveError}</p>}
              <Button type="button" variant="ghost" onClick={t.cancel}>
                Cancel
              </Button>
              <Button type="submit" disabled={!t.canSave}>
                {t.isSaving ? "Creating…" : "Create task"}
              </Button>
            </div>
          </form>
        </Card>
      )}

      {t.noBooths && (
        <Button variant="ghost" nativeButton={false} render={<Link href="/dashboard" />} className="self-start">
          Back to dashboard
        </Button>
      )}
    </div>
  );
}
