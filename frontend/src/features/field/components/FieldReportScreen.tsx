"use client";
import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { useReportIssue } from "../hooks/useReportIssue";
import { ReportIssueForm } from "./ReportIssueForm";

export function FieldReportScreen() {
  const r = useReportIssue();
  return (
    <div className="flex flex-col gap-4">
      <Link href={r.backHref} className="inline-flex w-fit items-center gap-1.5 rounded-md text-sm text-text-subtle hover:text-text">
        <ArrowLeft size={16} strokeWidth={1.75} /> {r.backLabel}
      </Link>
      <div>
        <h1 className="text-2xl font-medium tracking-tight text-text">Report something</h1>
        <p className="text-sm text-text-subtle">Your leader sees this immediately</p>
      </div>
      <ReportIssueForm r={r} />
    </div>
  );
}
