"use client";
import { motion } from "motion/react";
import { CloudOff, Megaphone, Newspaper } from "lucide-react";
import { PageHeader } from "@/components/layout/PageHeader";
import { EmptyState } from "@/components/shared/EmptyState";
import { SectionHeader } from "@/components/shared/SectionHeader";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { fadeUp, stagger } from "@/lib/motion";
import { useAnnouncements } from "../hooks/useAnnouncements";
import { AnnouncementCard } from "./AnnouncementCard";
import { NewAnnouncementButton } from "./NewAnnouncementButton";

export function AnnouncementsScreen() {
  const a = useAnnouncements();
  const newButton = a.canAnnounce && <NewAnnouncementButton />;
  const announcement = (x: (typeof a.fresh)[number]) => (
    <motion.li key={x.id} variants={fadeUp}>
      <AnnouncementCard
        title={x.title}
        body={x.body}
        meta={x.meta}
        priority={x.priorityChip}
        requireAck={x.require_ack}
        percent={x.percent}
        progressText={x.progressText}
        allDone={x.allDone}
        outstanding={x.outstanding}
        remindLabel={x.remindLabel}
        canRemind={a.canAnnounce}
        reminding={a.remindingId === x.id}
        remindedCount={a.reminded?.id === x.id ? a.reminded.count : null}
        onRemind={() => a.remind(x.id)}
        isNew={x.is_new}
        reading={a.readingId === x.id}
        onRead={() => a.markRead(x.id)}
      />
    </motion.li>
  );

  return (
    <div className="flex flex-col gap-6">
      <PageHeader description="Separate from chat · these can require acknowledgement" title="Announcements" actions={newButton} />

      {a.remindError && <p role="alert" className="text-sm text-danger">{a.remindError}</p>}
      {a.readError && <p role="alert" className="text-sm text-danger">{a.readError}</p>}

      {a.error ? (
        <EmptyState icon={CloudOff} title="Couldn't load announcements" description={a.error} action={<Button variant="outline" onClick={a.retry}>Try again</Button>} />
      ) : a.isLoading ? (
        <div aria-busy aria-label="Loading announcements" className="flex max-w-3xl flex-col gap-4">
          {[0, 1, 2].map((i) => <Skeleton key={i} className="h-44 rounded-lg" />)}
        </div>
      ) : a.fresh.length === 0 && a.history.length === 0 ? (
        <EmptyState icon={Megaphone} title="No announcements yet" description="Announcements go to booth phones and can ask people to acknowledge them." action={newButton} />
      ) : (
        <div className="flex max-w-3xl flex-col gap-6">
          {a.fresh.length > 0 && <section className="flex flex-col gap-3" aria-labelledby="staff-announcements-new">
            <SectionHeader id="staff-announcements-new" title="New" />
            <motion.ul variants={stagger} initial="hidden" animate="show" className="flex flex-col gap-4">
              {a.fresh.map(announcement)}
            </motion.ul>
            {a.moreFresh && <Button variant="outline" className="self-start" disabled={a.loadingFresh} onClick={a.loadMoreFresh}>
              {a.loadingFresh ? "Loading…" : "Load more new announcements"}
            </Button>}
          </section>}
          <section className="flex flex-col gap-3" aria-labelledby="staff-announcements-history">
            <SectionHeader id="staff-announcements-history" title="Earlier announcements" />
            {a.history.length > 0 ? (
              <motion.ul variants={stagger} initial="hidden" animate="show" className="flex flex-col gap-4">
                {a.history.map(announcement)}
              </motion.ul>
            ) : <EmptyState size="compact" icon={Newspaper} title="No earlier announcements." />}
            {a.moreHistory && <Button variant="outline" className="self-start" disabled={a.loadingHistory} onClick={a.loadMoreHistory}>
              {a.loadingHistory ? "Loading…" : "Load older announcements"}
            </Button>}
          </section>
        </div>
      )}
    </div>
  );
}
