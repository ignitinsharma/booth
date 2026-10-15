"use client";
import Link from "next/link";
import { motion } from "motion/react";
import { CloudOff, Megaphone, Plus } from "lucide-react";
import { PageHeader } from "@/components/layout/PageHeader";
import { EmptyState } from "@/components/shared/EmptyState";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { fadeUp, stagger } from "@/lib/motion";
import { useAnnouncements } from "../hooks/useAnnouncements";
import { AnnouncementCard } from "./AnnouncementCard";

export function AnnouncementsScreen() {
  const a = useAnnouncements();
  const newButton = a.canAnnounce && (
    <Button nativeButton={false} render={<Link href="/announcements/new" />}>
      <Plus /> New announcement
    </Button>
  );

  return (
    <div className="flex flex-col gap-6">
      <PageHeader eyebrow="Separate from chat · these can require acknowledgement" title="Announcements" actions={newButton} />

      {a.remindError && <p role="alert" className="text-sm text-data-red">{a.remindError}</p>}

      {a.error ? (
        <EmptyState icon={CloudOff} title="Couldn't load announcements" message={a.error} action={<Button variant="outline" onClick={a.retry}>Try again</Button>} />
      ) : a.isLoading ? (
        <div aria-busy aria-label="Loading announcements" className="flex max-w-3xl flex-col gap-4">
          {[0, 1, 2].map((i) => <Skeleton key={i} className="h-44 rounded-card" />)}
        </div>
      ) : a.announcements.length === 0 ? (
        <EmptyState icon={Megaphone} title="No announcements yet" message="Announcements go to booth phones and can ask people to acknowledge them." action={newButton} />
      ) : (
        <motion.ul variants={stagger} initial="hidden" animate="show" className="flex max-w-3xl flex-col gap-4">
          {a.announcements.map((x) => (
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
              />
            </motion.li>
          ))}
        </motion.ul>
      )}
    </div>
  );
}
