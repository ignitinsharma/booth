"use client";
import { useMutation, useQueryClient, type InfiniteData } from "@tanstack/react-query";
import { fieldActions } from "../api";
import { useOfflineQueue } from "../offline/useOfflineQueue";
import type { FieldAnnouncement, FieldHome } from "../types";

/** Read actions share the field app's offline queue and keep visible counts in sync. */
export function useFieldAnnouncementRead() {
  const queryClient = useQueryClient();
  const queue = useOfflineQueue();
  const read = useMutation({
    mutationFn: (announcement: FieldAnnouncement) => queue.sendOrQueue(fieldActions.ack(announcement.id, announcement.is_new)),
    onSuccess: async (result, announcement) => {
      if (result.queued) {
        queryClient.setQueryData<FieldHome>(["field-home"], (old) => old && {
          ...old,
          announcements: old.announcements.filter((item) => item.id !== announcement.id),
        });
        queryClient.setQueryData<InfiniteData<FieldAnnouncement[], number | null>>(["field-announcements", "new"], (old) => old && ({
          ...old,
          pages: old.pages.map((page) => page.filter((item) => item.id !== announcement.id)),
        }));
        queryClient.setQueryData<InfiniteData<FieldAnnouncement[], number | null>>(["field-announcements", "read"], (old) => old && ({
          ...old,
          pages: old.pages.map((page) => page.map((item) => item.id === announcement.id ? { ...item, acknowledged: true } : item)),
        }));
        return;
      }
      await Promise.all(["field-home", "field-badges", "field-announcements"].map((key) =>
        queryClient.invalidateQueries({ queryKey: [key] })));
    },
  });

  return {
    markRead: read.mutate,
    readingId: read.isPending ? read.variables.id : null,
    readError: read.error?.message ?? "",
    queuedReadIds: new Set(queue.items.flatMap((item) => {
      const match = /^\/announcements\/(\d+)\/read$/.exec(item.path);
      return match ? [Number(match[1])] : [];
    })),
  };
}
