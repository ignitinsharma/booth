"use client";
import { Loader2, UserPlus } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { ChoiceGroup } from "@/components/ui/choice-group";
import { NEW_ROLES, useCreateUser } from "../hooks/useCreateUser";
import type { AccountCreated } from "../types";
import { ConstituencyPicker } from "./ConstituencyPicker";

type Props = {
  isTenant: boolean;
  constituencies: { id: number; name: string }[];
  onCreated: (created: AccountCreated) => void;
  onClose: () => void;
};

/** Rendered only while open, so every opening starts with an empty form. */
export function CreateUserDialog({ isTenant, constituencies, onCreated, onClose }: Props) {
  const c = useCreateUser(onCreated);
  const f = c.fields;
  const roles = isTenant ? NEW_ROLES.filter((r) => r.value !== "admin") : NEW_ROLES;
  return (
    <Dialog open onOpenChange={(open) => !open && !c.isSaving && onClose()}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Create account</DialogTitle>
          <DialogDescription>A temporary password is shown once after saving</DialogDescription>
        </DialogHeader>
        <form onSubmit={c.submit} noValidate aria-busy={c.isSaving} className="min-w-0">
          <fieldset disabled={c.isSaving} className="flex min-w-0 flex-col gap-5">
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div className="flex min-w-0 flex-col gap-2">
                <Label htmlFor="acc-name">Name</Label>
                <Input id="acc-name" maxLength={120} value={f.name} onChange={(e) => c.setName(e.target.value)}
                       aria-invalid={!!c.nameError} aria-describedby={c.nameError || c.nameCheckError || c.isCheckingName ? "acc-name-status" : undefined} autoFocus />
                {c.isCheckingName && <p id="acc-name-status" role="status" className="text-xs text-text-subtle">Checking...</p>}
                {c.nameError && <p id="acc-name-status" role="alert" className="text-xs text-danger">{c.nameError}</p>}
                {c.nameCheckError && <p id="acc-name-status" role="alert" className="text-xs text-danger">{c.nameCheckError}</p>}
              </div>
              <div className="flex min-w-0 flex-col gap-2">
                <Label htmlFor="acc-phone">Phone</Label>
                <Input id="acc-phone" type="tel" inputMode="numeric" value={f.phone} onChange={(e) => c.setPhone(e.target.value)} placeholder="98140 12345" />
              </div>
            </div>

            <div className="flex flex-col gap-2">
              <span className="text-sm font-medium text-text">Role</span>
              <ChoiceGroup label="Role" items={roles} value={f.role} onChange={c.setRole} />
            </div>

            {!isTenant && c.isLeader && (
              <div className="flex flex-col gap-2">
                <span className="text-sm font-medium text-text">Constituencies</span>
                <ConstituencyPicker constituencies={constituencies} selected={f.constituency_ids} onToggle={c.toggleConstituency} />
              </div>
            )}

            <div className="flex flex-col-reverse items-stretch gap-3 sm:flex-row sm:items-center sm:justify-end">
              <p className="text-sm text-text-subtle sm:mr-auto">
                {c.saveError ? <span role="alert" className="text-danger">{c.saveError}</span> : f.role === "field" && "Assign booths from the Assign screen after."}
              </p>
              <Button type="button" variant="ghost" onClick={onClose}>
                Cancel
              </Button>
              <Button type="submit" disabled={!c.canSave}>
                {c.isSaving ? <Loader2 className="animate-spin" /> : <UserPlus />}
                {c.isSaving ? "Creating…" : "Create account"}
              </Button>
            </div>
          </fieldset>
        </form>
      </DialogContent>
    </Dialog>
  );
}
