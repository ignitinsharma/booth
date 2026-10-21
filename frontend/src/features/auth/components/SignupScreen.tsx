"use client";
import Image from "next/image";
import Link from "next/link";
import { Loader2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { useSignupForm } from "../hooks/useSignupForm";

function FieldError({ id, message }: { id: string; message?: string }) {
  return message ? <p id={id} role="alert" className="text-xs text-danger">{message}</p> : null;
}

export function SignupScreen() {
  const form = useSignupForm();
  const v = form.values;

  return (
    <main className="bg-page bg-grid-pattern flex min-h-dvh items-center justify-center p-4">
      <Card className="w-full max-w-md gap-6 px-6 py-8">
        <div className="flex flex-col items-center gap-3 text-center">
          <Image src="/icon.svg" alt="" width={56} height={56} className="rounded-md" loading="eager" />
          <div>
            <h1 className="text-2xl font-medium tracking-tight text-text">Create your workspace</h1>
            <p className="text-sm text-text-subtle">Your constituency becomes your workspace boundary</p>
          </div>
        </div>

        <form onSubmit={form.submit} className="flex flex-col gap-4" noValidate>
          <div className="flex flex-col gap-2">
            <Label htmlFor="name">Name</Label>
            <Input
              id="name"
              autoComplete="name"
              maxLength={120}
              value={v.name}
              onChange={(e) => form.setField("name", e.target.value)}
              aria-invalid={!!form.errors.name}
              aria-describedby={form.errors.name ? "name-error" : undefined}
              autoFocus
            />
            <FieldError id="name-error" message={form.errors.name} />
          </div>

          <div className="flex flex-col gap-2">
            <Label htmlFor="email">Email</Label>
            <Input
              id="email"
              type="email"
              autoComplete="email"
              value={v.email}
              onChange={(e) => form.setField("email", e.target.value)}
              aria-invalid={!!form.errors.email}
              aria-describedby={form.errors.email ? "email-error" : undefined}
            />
            <FieldError id="email-error" message={form.errors.email} />
          </div>

          <div className="flex flex-col gap-2">
            <Label htmlFor="constituency">Constituency</Label>
            <Input
              id="constituency"
              autoComplete="organization"
              value={v.constituency}
              onChange={(e) => form.setField("constituency", e.target.value)}
              aria-invalid={!!form.errors.constituency}
              aria-describedby={form.errors.constituency ? "constituency-error" : undefined}
            />
            <FieldError id="constituency-error" message={form.errors.constituency} />
          </div>

          <div className="flex flex-col gap-2">
            <Label htmlFor="password">Password</Label>
            <Input
              id="password"
              type="password"
              autoComplete="new-password"
              value={v.password}
              onChange={(e) => form.setField("password", e.target.value)}
              aria-invalid={!!form.errors.password}
              aria-describedby={form.errors.password ? "password-error" : undefined}
            />
            <FieldError id="password-error" message={form.errors.password} />
          </div>

          <div className="flex flex-col gap-2">
            <Label htmlFor="confirm">Confirm password</Label>
            <Input
              id="confirm"
              type="password"
              autoComplete="new-password"
              value={v.confirm}
              onChange={(e) => form.setField("confirm", e.target.value)}
              aria-invalid={!!form.errors.confirm}
              aria-describedby={form.errors.confirm ? "confirm-error" : undefined}
            />
            <FieldError id="confirm-error" message={form.errors.confirm} />
          </div>

          <p role="alert" className="min-h-5 text-sm text-danger">{form.formError}</p>

          <Button type="submit" size="lg" disabled={form.isSubmitting}>
            {form.isSubmitting && <Loader2 className="animate-spin" />}
            {form.isSubmitting ? "Creating workspace…" : "Create workspace"}
          </Button>
        </form>

        <div className="flex flex-col gap-2 text-center text-sm text-text-subtle">
          <p>
            Already have an account?{" "}
            <Link href="/admin/login" className="text-primary hover:underline">Sign in as admin</Link>
          </p>
          <p>
            Staff member?{" "}
            <Link href="/login" className="text-primary hover:underline">Staff sign in</Link>
          </p>
        </div>
      </Card>
    </main>
  );
}
