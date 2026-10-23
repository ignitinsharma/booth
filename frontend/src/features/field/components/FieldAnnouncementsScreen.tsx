"use client";
import { CloudOff, Megaphone, Newspaper } from "lucide-react";
import { EmptyState } from "@/components/shared/EmptyState";
import { PageContainer } from "@/components/layout/PageContainer";
import { PageHeader } from "@/components/layout/PageHeader";
import { SectionHeader } from "@/components/shared/SectionHeader";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { useFieldAnnouncements } from "../hooks/useFieldAnnouncements";
import { FieldAnnouncementCard } from "./FieldAnnouncementCard";
import { NewAnnouncementButton } from "@/features/announcements/components/NewAnnouncementButton";

export function FieldAnnouncementsScreen() {
  const a = useFieldAnnouncements();
  const header = <PageHeader title="Announcements" description="Updates for the booths you cover." actions={<NewAnnouncementButton />} />;

  if (a.error) {
    return <PageContainer>{header}<EmptyState icon={CloudOff} title="Couldn't load announcements" description={a.error}
                       action={<Button variant="outline" onClick={a.retry}>Try again</Button>} /></PageContainer>;
  }
  if (a.isLoading) {
    return <PageContainer className="gap-6">{header}<div aria-busy aria-label="Loading announcements" className="flex max-w-3xl flex-col gap-4">
      {[0, 1, 2].map((i) => <Skeleton key={i} className="h-44 rounded-lg" />)}
    </div></PageContainer>;
  }

  return (
    <PageContainer className="gap-6">
      {header}
      {a.readError && <p role="alert" className="text-sm text-danger">{a.readError}</p>}
      {a.fresh.length === 0 && a.history.length === 0 ? (
        <EmptyState icon={Megaphone} title="No announcements yet" description="Updates for your booths will appear here." action={<NewAnnouncementButton />} />
      ) : (
        <div className="flex max-w-3xl flex-col gap-6">
          {a.fresh.length > 0 && (
            <section className="flex flex-col gap-3" aria-labelledby="field-announcements-new">
              <SectionHeader id="field-announcements-new" title="New" />
              <ul className="flex flex-col gap-4">
                {a.fresh.map((item) => <li key={item.id}>
                  <FieldAnnouncementCard announcement={item} onRead={a.markRead} reading={a.readingId === item.id} />
                </li>)}
              </ul>
              {a.moreFresh && <Button variant="outline" className="self-start" disabled={a.loadingFresh} onClick={a.loadMoreFresh}>
                {a.loadingFresh ? "Loading…" : "Load more new announcements"}
              </Button>}
            </section>
          )}
          <section className="flex flex-col gap-3" aria-labelledby="field-announcements-history">
            <SectionHeader id="field-announcements-history" title="Earlier announcements" />
            {a.history.length > 0 ? (
              <ul className="flex flex-col gap-4">
                {a.history.map((item) => <li key={item.id}>
                  <FieldAnnouncementCard announcement={item} onRead={a.markRead} reading={a.readingId === item.id} />
                </li>)}
              </ul>
            ) : <EmptyState size="compact" icon={Newspaper} title="No earlier announcements." />}
            {a.moreHistory && <Button variant="outline" className="self-start" disabled={a.loadingHistory} onClick={a.loadMoreHistory}>
              {a.loadingHistory ? "Loading…" : "Load older announcements"}
            </Button>}
          </section>
        </div>
      )}
    </PageContainer>
  );
}
