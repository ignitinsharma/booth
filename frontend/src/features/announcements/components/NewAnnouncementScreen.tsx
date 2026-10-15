"use client";
import { PageHeader } from "@/components/layout/PageHeader";
import { Card } from "@/components/ui/card";
import { useNewAnnouncement } from "../hooks/useNewAnnouncement";
import { AnnouncementForm } from "./AnnouncementForm";

/** Full-page version of the form (direct visits and refreshes of /announcements/new). */
export function NewAnnouncementScreen() {
  const a = useNewAnnouncement();
  return (
    <div className="flex flex-col gap-6">
      <PageHeader eyebrow="Goes to booth phones and can ask people to acknowledge it" title="New announcement" />
      <Card className="max-w-2xl px-6">
        <AnnouncementForm a={a} />
      </Card>
    </div>
  );
}
