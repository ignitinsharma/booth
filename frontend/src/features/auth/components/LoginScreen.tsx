"use client";
import Image from "next/image";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { useLoginForm } from "../hooks/useLoginForm";

export function LoginScreen() {
  const form = useLoginForm();

  return (
    <main className="bg-page bg-grid-pattern flex min-h-dvh items-center justify-center p-4">
      <Card className="w-full max-w-sm gap-6 px-6 py-8">
        <div className="flex flex-col items-center gap-3 text-center">
          <Image src="/icon.svg" alt="" width={56} height={56} className="rounded-md" loading="eager" />
          <div>
            <h1 className="text-2xl font-medium tracking-tight text-text">Sign in to BoothOps</h1>
            <p className="text-sm text-text-subtle">Field operations for your campaign</p>
          </div>
        </div>

        <form onSubmit={form.submit} className="flex flex-col gap-4" noValidate>
          <div className="flex flex-col gap-2">
            <Label htmlFor="phone">Phone number</Label>
            <Input
              id="phone"
              type="tel"
              inputMode="numeric"
              autoComplete="username"
              placeholder="98140 12345"
              value={form.phone}
              onChange={(e) => form.setPhone(e.target.value)}
              aria-invalid={!!form.error}
              required
              autoFocus
            />
          </div>
          <div className="flex flex-col gap-2">
            <Label htmlFor="password">Password</Label>
            <Input
              id="password"
              type="password"
              autoComplete="current-password"
              value={form.password}
              onChange={(e) => form.setPassword(e.target.value)}
              aria-invalid={!!form.error}
              required
            />
          </div>

          <p role="alert" className="min-h-5 text-sm text-danger">{form.error}</p>

          <Button type="submit" size="lg" disabled={form.isSubmitting || !form.phone || !form.password}>
            {form.isSubmitting ? "Signing in…" : "Sign in"}
          </Button>
        </form>
      </Card>
    </main>
  );
}
