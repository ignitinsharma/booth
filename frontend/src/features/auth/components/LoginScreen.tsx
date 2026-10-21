"use client";
import Image from "next/image";
import Link from "next/link";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { useLoginForm } from "../hooks/useLoginForm";

type Props = { variant: "admin" | "staff" };

/** One form for both doors: admins sign in with email, staff with a phone number. */
export function LoginScreen({ variant }: Props) {
  const form = useLoginForm();
  const isAdmin = variant === "admin";

  return (
    <main className="bg-page bg-grid-pattern flex min-h-dvh items-center justify-center p-4">
      <Card className="w-full max-w-sm gap-6 px-6 py-8">
        <div className="flex flex-col items-center gap-3 text-center">
          <Image src="/icon.svg" alt="" width={56} height={56} className="rounded-md" loading="eager" />
          <div>
            <h1 className="text-2xl font-medium tracking-tight text-text">Sign in to BoothOps</h1>
            <p className="text-sm text-text-subtle">
              {isAdmin ? "Admin access to your workspace" : "Field operations for your campaign"}
            </p>
          </div>
        </div>

        <form onSubmit={form.submit} className="flex flex-col gap-4" noValidate>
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

          <Button type="submit" size="lg" disabled={form.isSubmitting || !form.identifier || !form.password}>
            {form.isSubmitting ? "Signing in…" : "Sign in"}
          </Button>
        </form>

        <div className="flex flex-col gap-2 text-center text-sm text-text-subtle">
          {isAdmin ? (
            <>
              <p>
                New here?{" "}
                <Link href="/admin/signup" className="text-primary hover:underline">Create a workspace</Link>
              </p>
              <p>
                Staff member?{" "}
                <Link href="/login" className="text-primary hover:underline">Staff sign in</Link>
              </p>
            </>
          ) : (
            <p>
              Admin?{" "}
              <Link href="/admin/login" className="text-primary hover:underline">Sign in with email</Link>
            </p>
          )}
        </div>
      </Card>
    </main>
  );
}
