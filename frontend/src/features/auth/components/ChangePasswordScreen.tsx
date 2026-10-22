"use client";
import { useEffect } from "react";
import { CircleCheck } from "lucide-react";
import { PageHeader } from "@/components/layout/PageHeader";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { useChangePasswordForm, type PasswordField } from "../hooks/useChangePasswordForm";

const FIELDS: { name: PasswordField; label: string; autoComplete: string }[] = [
  { name: "current", label: "Current password", autoComplete: "current-password" },
  { name: "new", label: "New password (at least 8 characters)", autoComplete: "new-password" },
  { name: "confirm", label: "Repeat new password", autoComplete: "new-password" },
];

/** The change-password form on its own, shared by the leader page and the field app (/user/password). */
export function ChangePasswordForm({ className, onSuccess, onBusyChange }: { className?: string; onSuccess?: () => void; onBusyChange?: (busy: boolean) => void }) {
  const form = useChangePasswordForm(onSuccess);
  useEffect(() => { onBusyChange?.(form.isSaving); }, [form.isSaving, onBusyChange]);
  return (
    <Card className={className ?? "max-w-md px-6"}>
      <form onSubmit={form.submit} className="flex flex-col gap-4" noValidate>
        {FIELDS.map((field) => (
          <div key={field.name} className="flex flex-col gap-2">
            <Label htmlFor={field.name}>{field.label}</Label>
            <Input
              id={field.name}
              type="password"
              autoComplete={field.autoComplete}
              value={form.values[field.name]}
              onChange={(e) => form.setField(field.name, e.target.value)}
              aria-invalid={!!form.error}
              required
            />
          </div>
        ))}

        <p role="status" className="flex min-h-5 items-center gap-2 text-sm">
          {form.error && <span className="text-danger">{form.error}</span>}
          {form.saved && (
            <span className="flex items-center gap-2 text-success">
              <CircleCheck size={18} strokeWidth={1.75} /> Password changed
            </span>
          )}
        </p>

        <Button type="submit" size="lg" disabled={!form.canSubmit} className="self-start">
          {form.isSaving ? "Saving…" : "Save password"}
        </Button>
      </form>
    </Card>
  );
}

export function ChangePasswordScreen() {
  return (
    <>
      <PageHeader eyebrow="Account" title="Change password" />
      <ChangePasswordForm />
    </>
  );
}
