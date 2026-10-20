"use client";
import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { ChangePasswordForm } from "@/features/auth/components/ChangePasswordScreen";

/** The shared change-password form inside the field app (the leader page lives in the staff area). */
export function FieldPasswordScreen() {
  return (
    <div className="flex flex-col gap-4">
      <Link href="/user/me" className="inline-flex w-fit items-center gap-1.5 rounded-md text-sm text-text-subtle hover:text-text">
        <ArrowLeft size={16} strokeWidth={1.75} /> Me
      </Link>
      <h1 className="text-2xl font-semibold tracking-tight text-text">Change password</h1>
      <ChangePasswordForm className="px-4" />
    </div>
  );
}
