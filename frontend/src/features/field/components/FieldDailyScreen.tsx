"use client";
import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { useDailyUpdate } from "../hooks/useDailyUpdate";
import { DailyUpdateForm } from "./DailyUpdateForm";

export function FieldDailyScreen() {
  const d = useDailyUpdate();
  return (
    <div className="flex flex-col gap-4">
      <Link href="/user" className="inline-flex w-fit items-center gap-1.5 rounded-md text-sm text-text-subtle hover:text-text">
        <ArrowLeft size={16} strokeWidth={1.75} /> Home
      </Link>
      <div>
        <h1 className="text-2xl font-medium tracking-tight text-text">Daily update</h1>
        <p className="text-sm text-text-subtle">{d.date || " "}</p>
      </div>
      <DailyUpdateForm d={d} />
    </div>
  );
}
