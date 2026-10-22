"use client";
import Link from "next/link";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { useLoginForm } from "../hooks/useLoginForm";
import { AuthFormHeader } from "./AuthFormHeader";
import { AuthShell } from "./AuthShell";
import { AuthSwitch } from "./AuthSwitch";
import { FieldError } from "./FieldError";
import { PasswordInput } from "./PasswordInput";

type Props = { variant: "admin" | "staff" };

/** One form for both doors: admins sign in with email, staff with a phone number. */
export function LoginScreen({ variant }: Props) {
  const form = useLoginForm();
  const isAdmin = variant === "admin";

  return (
    <AuthShell>
      <div className="flex flex-col gap-8">
        {isAdmin && <AuthSwitch active="signin" />}

        <AuthFormHeader
          title="Sign in to BoothOps"
          description={
            isAdmin
              ? "Admin access to your workspace with the email you signed up with."
              : "Sign in with the phone number your supervisor issued."
          }
        />

        <form onSubmit={form.submit} className="flex flex-col gap-5" noValidate>
          <div className="flex flex-col gap-2">
            <Label htmlFor="identifier">{isAdmin ? "Email" : "Phone number"}</Label>
            <Input
              id="identifier"
              type={isAdmin ? "email" : "tel"}
              inputMode={isAdmin ? "email" : "numeric"}
              autoComplete="username"
              placeholder={isAdmin ? "you@example.com" : "98140 12345"}
              value={form.identifier}
              onChange={(e) => form.setIdentifier(e.target.value)}
              aria-invalid={!!form.errors.identifier}
              aria-describedby={form.errors.identifier ? "identifier-error" : undefined}
              className="text-base md:text-sm"
              required
              autoFocus
            />
            <FieldError id="identifier-error" message={form.errors.identifier} />
          </div>

          <div className="flex flex-col gap-2">
            <Label htmlFor="password">Password</Label>
            <PasswordInput
              id="password"
              autoComplete="current-password"
              placeholder="Enter your password"
              value={form.password}
              onChange={(e) => form.setPassword(e.target.value)}
              aria-invalid={!!form.errors.password}
              aria-describedby={form.errors.password ? "password-error" : undefined}
              required
            />
            <FieldError id="password-error" message={form.errors.password} />
            <Link
              href={isAdmin ? "/forgot-password?from=admin" : "/forgot-password?from=staff"}
              className="self-end text-sm text-primary hover:underline">
              Forgot password?
            </Link>
          </div>

          <p id="login-error" role="alert" aria-live="polite" className="min-h-5 text-sm text-danger">
            {form.error}
          </p>

          <Button type="submit" size="lg" disabled={form.isSubmitting}>
            {form.isSubmitting ? "Signing in…" : "Sign in"}
          </Button>
        </form>

        <div className="border-t border-border pt-6 text-sm text-text-subtle">
          {isAdmin ? (
            <p>
              Staff member?{" "}
              <Link href="/login" className="text-primary hover:underline">
                Sign in with phone
              </Link>
            </p>
          ) : (
            <p>
              Admin?{" "}
              <Link href="/admin/login" className="text-primary hover:underline">
                Sign in with email
              </Link>
            </p>
          )}
        </div>
      </div>
    </AuthShell>
  );
}
