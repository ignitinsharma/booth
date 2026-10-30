"use client";
import { motion } from "motion/react";
import { useReducedMotion } from "motion/react";
import { useEffect } from "react";
import { CloudOff, Megaphone } from "lucide-react";
import { PageHeader } from "@/components/layout/PageHeader";
import { EmptyState } from "@/components/shared/EmptyState";
import { Button } from "@/components/ui/button";
import { SkeletonCard } from "@/components/skeleton/SkeletonCard";
import { SkeletonLine } from "@/components/skeleton/SkeletonLine";
import { SkeletonPill } from "@/components/skeleton/SkeletonPill";
import { SkeletonRegion } from "@/components/skeleton/SkeletonRegion";
import { fadeUp, stagger } from "@/lib/motion";
import { useAnnouncements } from "../hooks/useAnnouncements";
import { AnnouncementCard } from "./AnnouncementCard";
import { NewAnnouncementButton } from "./NewAnnouncementButton";
import { cn } from "@/lib/utils";

export function AnnouncementsScreen() {
  const a = useAnnouncements();
  const reducedMotion = useReducedMotion();
  const { highlightId, clearLinkId, clearHighlight } = a;
  const newButton = a.canAnnounce && <NewAnnouncementButton />;

  useEffect(() => {
    if (!highlightId) return;
    const row = document.getElementById(`announcement-${highlightId}`);
    if (!row) return;
    row.scrollIntoView({ behavior: reducedMotion ? "auto" : "smooth", block: "center" });
    clearLinkId();
    const timer = window.setTimeout(clearHighlight, 2500);
    return () => window.clearTimeout(timer);
  }, [highlightId, clearHighlight, clearLinkId, reducedMotion]);

  return (
    <div className="flex flex-col gap-6">
      <PageHeader eyebrow="Separate from chat · these can require acknowledgement" title="Announcements" actions={newButton} />

      {a.remindError && <p role="alert" className="text-sm text-danger">{a.remindError}</p>}

      {a.error ? (
        <EmptyState icon={CloudOff} title="Couldn't load announcements" message={a.error} action={<Button variant="outline" onClick={a.retry}>Try again</Button>} />
      ) : a.isLoading ? (
        <SkeletonRegion label="Loading announcements" className="flex max-w-3xl flex-col gap-4">
          {[0, 1, 2].map((i) => (
            <SkeletonCard key={i} className="gap-3 px-5">
              <div className="flex items-start justify-between gap-3">
                <div className="flex min-w-0 flex-1 flex-col gap-2">
                  <SkeletonLine className="h-5 w-48 max-w-full" />
                  <SkeletonLine className="h-3 w-32" />
                </div>
                <SkeletonPill />
              </div>
              <div className="flex flex-col gap-2">
                <SkeletonLine className="h-3.5 w-full" />
                <SkeletonLine className="h-3.5 w-5/6" />
                <SkeletonLine className="h-3.5 w-2/3" />
              </div>
              <div className="flex items-center gap-3 border-t border-border/60 pt-3">
                <SkeletonLine className="h-2 w-28 rounded-full" />
                <SkeletonLine className="h-3 w-20" />
                <SkeletonPill className="ml-auto h-8 w-24" />
              </div>
            </SkeletonCard>
          ))}
        </SkeletonRegion>
      ) : a.announcements.length === 0 ? (
        <EmptyState icon={Megaphone} title="No announcements yet" message="Announcements go to booth phones and can ask people to acknowledge them." action={newButton} />
      ) : (
        <motion.ul variants={reducedMotion ? undefined : stagger} initial={reducedMotion ? false : "hidden"} animate="show" className="flex max-w-3xl flex-col gap-4">
          {a.announcements.map((x) => (
            <motion.li key={x.id} id={`announcement-${x.id}`} variants={reducedMotion ? undefined : fadeUp}
              className={cn("scroll-mt-6 rounded-xl", a.highlightId === x.id && "ring-2 ring-primary")}>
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
