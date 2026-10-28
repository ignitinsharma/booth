"use client";
import Link from "next/link";
import { Loader2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { useForgotPasswordForm } from "../hooks/useForgotPasswordForm";
import { AuthFormHeader } from "./AuthFormHeader";
import { AuthShell } from "./AuthShell";
import { FieldError } from "./FieldError";
import { PasswordInput } from "./PasswordInput";
import { PasswordStrengthMeter } from "./PasswordStrengthMeter";

export function ForgotPasswordScreen() {
  const form = useForgotPasswordForm();
  const v = form.values;

  return (
    <AuthShell>
      <div className="flex flex-col gap-8">
        <AuthFormHeader title="Reset your password" description="Use the phone number linked to your account." />

        {form.success ? (
          <div className="flex flex-col gap-6" role="status" aria-live="polite">
            <p className="text-sm leading-relaxed text-text">{form.success}</p>
            <Button nativeButton={false} render={<Link href={form.returnTo} onClick={form.clear} />}>Back to sign in</Button>
          </div>
        ) : (
          <form onSubmit={form.submit} className="flex flex-col gap-4" noValidate>
            <div className="flex flex-col gap-2">
              <Label htmlFor="phone">Phone number</Label>
              <Input id="phone" type="tel" inputMode="numeric" autoComplete="tel" maxLength={20}
                placeholder="e.g. 98140 12345" value={v.phone} onChange={(e) => form.setField("phone", e.target.value)}
                aria-invalid={!!form.errors.phone} aria-describedby={form.errors.phone ? "phone-error" : undefined}
                className="text-base md:text-sm" autoFocus />
              <FieldError id="phone-error" message={form.errors.phone} />
            </div>

            <div className="flex flex-col gap-2">
              <Label htmlFor="password">New password</Label>
              <PasswordInput id="password" autoComplete="new-password" placeholder="Create a new password (8+ characters)" value={v.password}
                onChange={(e) => form.setField("password", e.target.value)}
                aria-invalid={!!form.errors.password}
                aria-describedby={form.errors.password ? "password-error" : undefined} />
              <PasswordStrengthMeter password={v.password} />
              <FieldError id="password-error" message={form.errors.password} />
            </div>

            <div className="flex flex-col gap-2">
              <Label htmlFor="confirm">Confirm new password</Label>
              <PasswordInput id="confirm" autoComplete="new-password" placeholder="Enter the new password again" value={v.confirm}
                onChange={(e) => form.setField("confirm", e.target.value)}
                aria-invalid={!!form.errors.confirm}
                aria-describedby={form.errors.confirm ? "confirm-error" : undefined} />
              <FieldError id="confirm-error" message={form.errors.confirm} />
            </div>

            <p role="alert" aria-live="polite" className="min-h-5 text-sm text-danger">{form.formError}</p>
            <Button type="submit" size="lg" disabled={form.isSubmitting}>
              {form.isSubmitting && <Loader2 className="animate-spin" />}
              {form.isSubmitting ? "Resetting password…" : "Reset password"}
            </Button>
          </form>
        )}

        {!form.success && (
          <div className="border-t border-border pt-6 text-sm text-text-subtle">
            <Link href={form.returnTo} onClick={form.clear} className="text-primary hover:underline">Back to sign in</Link>
          </div>
        )}
      </div>
    </AuthShell>
  );
}
