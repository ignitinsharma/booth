"use client";
import { ThreadList } from "@/features/messages";
import { Card } from "@/components/ui/card";
import { useFieldInbox } from "../hooks/useFieldMessages";

export function FieldMessagesScreen() {
  const m = useFieldInbox();
  return (
    <div className="flex flex-col gap-4">
      <h1 className="text-2xl font-medium tracking-tight text-text">Messages</h1>
      <Card size="sm" className="gap-0 py-0">
        <ThreadList threads={m.threads} loading={m.loading} error={m.error} onRetry={m.retry} onOpen={m.open} />
      </Card>
    </div>
  );
}
