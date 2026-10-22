"use client";
import { motion } from "motion/react";
import { CloudOff, Megaphone, Plus } from "lucide-react";
import { PageHeader } from "@/components/layout/PageHeader";
import { EmptyState } from "@/components/shared/EmptyState";
import { Button } from "@/components/ui/button";
import { usePrefetchOnIntent } from "@/hooks/usePrefetchOnIntent";
import { preloadModal } from "@/lib/modal-registry";
import { useModalStore } from "@/lib/modal-store";
import { announcementBoothsQuery } from "../announcement-options";
import { announcementsApi } from "../api";
import { Skeleton } from "@/components/ui/skeleton";
import { fadeUp, stagger } from "@/lib/motion";
import { useAnnouncements } from "../hooks/useAnnouncements";
import { AnnouncementCard } from "./AnnouncementCard";

export function AnnouncementsScreen() {
  const a = useAnnouncements();
  const open = useModalStore((s) => s.open);
  const options = announcementBoothsQuery();
  const warm = usePrefetchOnIntent(options.queryKey, announcementsApi.booths);
  const preload = () => { preloadModal("newAnnouncement"); warm.onPointerEnter(); };
  const newButton = a.canAnnounce && (
    <Button onPointerEnter={preload} onFocus={preload} onTouchStart={preload} onClick={(event) => open("newAnnouncement", {}, event.currentTarget)}>
      <Plus /> New announcement
    </Button>
  );

  return (
    <div className="flex flex-col gap-6">
      <PageHeader eyebrow="Separate from chat · these can require acknowledgement" title="Announcements" actions={newButton} />

      {a.remindError && <p role="alert" className="text-sm text-danger">{a.remindError}</p>}

      {a.error ? (
        <EmptyState icon={CloudOff} title="Couldn't load announcements" message={a.error} action={<Button variant="outline" onClick={a.retry}>Try again</Button>} />
      ) : a.isLoading ? (
        <div aria-busy aria-label="Loading announcements" className="flex max-w-3xl flex-col gap-4">
          {[0, 1, 2].map((i) => <Skeleton key={i} className="h-44 rounded-lg" />)}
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
