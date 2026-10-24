"use client";
import { CloudOff, Megaphone, Newspaper } from "lucide-react";
import { EmptyState } from "@/components/shared/EmptyState";
import { PageContainer } from "@/components/layout/PageContainer";
import { PageHeader } from "@/components/layout/PageHeader";
import { SectionHeader } from "@/components/shared/SectionHeader";
import { Button } from "@/components/ui/button";
import { useFieldAnnouncements } from "../hooks/useFieldAnnouncements";
import { FieldAnnouncementCard } from "./FieldAnnouncementCard";
import { NewAnnouncementButton } from "@/features/announcements/components/NewAnnouncementButton";
import { AnnouncementCardSkeletons } from "@/features/announcements/components/AnnouncementCardSkeleton";

export function FieldAnnouncementsScreen() {
  const a = useFieldAnnouncements();
  const header = <PageHeader title="Announcements" description="Updates for the booths you cover." actions={<NewAnnouncementButton />} />;

  return (
    <PageContainer className="gap-6">
      {header}
      {a.readError && <p role="alert" className="text-sm text-danger">{a.readError}</p>}
      {!a.isLoading && !a.error && a.fresh.length === 0 && a.history.length === 0 ? (
        <EmptyState icon={Megaphone} title="No announcements yet" description="Updates for your booths will appear here." action={<NewAnnouncementButton />} />
      ) : (
        <div className="flex max-w-3xl flex-col gap-6">
          {(a.freshLoading || !!a.freshError || a.fresh.length > 0) && (
            <section className="flex flex-col gap-3" aria-labelledby="field-announcements-new">
              <SectionHeader id="field-announcements-new" title="New" />
              {a.freshLoading ? <AnnouncementCardSkeletons field count={2} label="Loading new announcements" /> : a.freshError ? (
                <EmptyState size="compact" icon={CloudOff} title="Couldn't load new announcements" description={a.freshError}
                  action={<Button variant="outline" onClick={a.retry}>Try again</Button>} />
              ) : <ul className="flex flex-col gap-4">
                {a.fresh.map((item) => <li key={item.id}>
                  <FieldAnnouncementCard announcement={item} onRead={a.markRead} reading={a.readingId === item.id} />
                </li>)}
              </ul>}
              {a.moreFresh && <Button variant="outline" className="self-start" disabled={a.loadingFresh} onClick={a.loadMoreFresh}>
                {a.loadingFresh ? "Loading…" : "Load more new announcements"}
              </Button>}
            </section>
          )}
          <section className="flex flex-col gap-3" aria-labelledby="field-announcements-history">
            <SectionHeader id="field-announcements-history" title="Earlier announcements" />
            {a.historyLoading ? <AnnouncementCardSkeletons field count={2} label="Loading earlier announcements" /> : a.historyError ? (
              <EmptyState size="compact" icon={CloudOff} title="Couldn't load earlier announcements" description={a.historyError}
                action={<Button variant="outline" onClick={a.retry}>Try again</Button>} />
            ) : a.history.length > 0 ? (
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
