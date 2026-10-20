"use client";
import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { useFieldTask } from "../hooks/useFieldTask";
import { FieldTaskContent } from "./FieldTaskContent";

export function FieldTaskScreen() {
  const f = useFieldTask();
  const back = (
    <Link href="/user/tasks" className="inline-flex w-fit items-center gap-1.5 rounded-md text-sm text-text-subtle hover:text-text">
      <ArrowLeft size={16} strokeWidth={1.75} /> My tasks
    </Link>
  );
  return <FieldTaskContent f={f} back={back} />;
}
