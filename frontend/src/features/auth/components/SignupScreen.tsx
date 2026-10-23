"use client";
import Link from "next/link";
import { Loader2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { useSignupForm } from "../hooks/useSignupForm";
import { AuthFormHeader } from "./AuthFormHeader";
import { AuthShell } from "./AuthShell";
import { AuthSwitch } from "./AuthSwitch";
import { FieldError } from "./FieldError";
import { PasswordInput } from "./PasswordInput";
import { PasswordStrengthMeter } from "./PasswordStrengthMeter";

export function SignupScreen() {
  const form = useSignupForm();
  const v = form.values;

  return (
    <AuthShell>
      <div className="flex flex-col gap-8">
        <AuthSwitch active="signup" />

        <AuthFormHeader
          title="Create your workspace"
          description="Your constituency becomes your workspace boundary."
        />

        <form onSubmit={form.submit} className="flex flex-col gap-4" noValidate>
          <div className="flex flex-col gap-2">
            <Label htmlFor="name">Name</Label>
            <Input
              id="name"
              autoComplete="name"
              maxLength={120}
              placeholder="Your full name"
              value={v.name}
              onChange={(e) => form.setField("name", e.target.value)}
              aria-invalid={!!form.errors.name}
              aria-describedby={form.errors.name ? "name-error" : undefined}
              className="text-base md:text-sm"
              autoFocus
            />
            <FieldError id="name-error" message={form.errors.name} />
          </div>

          <div className="flex flex-col gap-2">
            <Label htmlFor="phone">Recovery phone</Label>
            <Input
              id="phone"
              type="tel"
              inputMode="numeric"
              autoComplete="tel"
              maxLength={20}
              placeholder="e.g. 98140 12345"
              value={v.phone}
              onChange={(e) => form.setField("phone", e.target.value)}
              aria-invalid={!!form.errors.phone}
              aria-describedby={form.errors.phone ? "phone-error" : "phone-help"}
              className="text-base md:text-sm"
            />
            <p id="phone-help" className="text-xs text-text-subtle">
              Used only to recover your account. Only the last two digits are ever shown.
            </p>
            <FieldError id="phone-error" message={form.errors.phone} />
          </div>

          <div className="flex flex-col gap-2">
            <Label htmlFor="email">Email</Label>
            <Input
              id="email"
              type="email"
              autoComplete="email"
              placeholder="you@example.com"
              value={v.email}
              onChange={(e) => form.setField("email", e.target.value)}
              aria-invalid={!!form.errors.email}
              aria-describedby={form.errors.email ? "email-error" : undefined}
              className="text-base md:text-sm"
            />
            <FieldError id="email-error" message={form.errors.email} />
          </div>

          <div className="flex flex-col gap-2">
            <Label htmlFor="constituency">Constituency</Label>
            <Input
              id="constituency"
              autoComplete="organization"
              placeholder="e.g. Ludhiana East"
              value={v.constituency}
              onChange={(e) => form.setField("constituency", e.target.value)}
              aria-invalid={!!form.errors.constituency}
              aria-describedby={form.errors.constituency ? "constituency-error" : undefined}
              className="text-base md:text-sm"
            />
            <FieldError id="constituency-error" message={form.errors.constituency} />
          </div>

          <div className="flex flex-col gap-2">
            <Label htmlFor="password">Password</Label>
            <PasswordInput
              id="password"
              autoComplete="new-password"
              placeholder="Create a password (8+ characters)"
              value={v.password}
              onChange={(e) => form.setField("password", e.target.value)}
              aria-invalid={!!form.errors.password}
              aria-describedby={form.errors.password ? "password-error" : undefined}
            />
            <PasswordStrengthMeter password={v.password} />
            <FieldError id="password-error" message={form.errors.password} />
          </div>

          <div className="flex flex-col gap-2">
            <Label htmlFor="confirm">Confirm password</Label>
            <PasswordInput
              id="confirm"
              autoComplete="new-password"
              placeholder="Enter the same password again"
              value={v.confirm}
              onChange={(e) => form.setField("confirm", e.target.value)}
              aria-invalid={!!form.errors.confirm}
              aria-describedby={form.errors.confirm ? "confirm-error" : undefined}
            />
            <FieldError id="confirm-error" message={form.errors.confirm} />
          </div>

          <p role="alert" aria-live="polite" className="min-h-5 text-sm text-danger">
            {form.formError}
          </p>

          <Button type="submit" size="lg" disabled={form.isSubmitting}>
            {form.isSubmitting && <Loader2 className="animate-spin" />}
            {form.isSubmitting ? "Creating workspace…" : "Create workspace"}
          </Button>
        </form>

        <div className="flex flex-col gap-2 border-t border-border pt-6 text-sm text-text-subtle">
          <p>
            Already have a workspace?{" "}
            <Link href="/admin/login" className="text-primary hover:underline">
              Sign in as admin
            </Link>
          </p>
          <p>
            Staff member?{" "}
            <Link href="/login" className="text-primary hover:underline">
              Staff sign in
            </Link>
          </p>
        </div>
      </div>
    </AuthShell>
  );
}
