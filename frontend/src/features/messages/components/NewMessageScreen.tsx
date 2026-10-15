"use client";
import { PageHeader } from "@/components/layout/PageHeader";
import { Card } from "@/components/ui/card";
import { useNewMessage } from "../hooks/useNewMessage";
import { NewMessageForm } from "./NewMessageForm";

/** Full-page version of the composer (direct visits and refreshes of /messages/new). */
export function NewMessageScreen() {
  const m = useNewMessage();
  return (
    <div className="flex flex-col gap-6">
      <PageHeader eyebrow="One person, one booth team, or many booths at once" title="New message" />
      <Card className="max-w-2xl px-6">
        <NewMessageForm m={m} />
      </Card>
    </div>
  );
}
