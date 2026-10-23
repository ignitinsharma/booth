"use client";

import { useQueryClient } from "@tanstack/react-query";
import { Plus } from "lucide-react";
import { Button } from "@/components/ui/button";
import { preloadModal } from "@/lib/modal-registry";
import { useModalStore } from "@/lib/modal-store";
import { announcementBoothsQuery } from "../announcement-options";

/** Shared staff/field trigger for the root announcement dialog. */
export function NewAnnouncementButton() {
  const open = useModalStore((state) => state.open);
  const queryClient = useQueryClient();
  const warm = () => {
    preloadModal("newAnnouncement");
    void queryClient.prefetchQuery(announcementBoothsQuery());
  };

  return <Button onPointerEnter={warm} onFocus={warm} onTouchStart={warm}
                 onClick={(event) => open("newAnnouncement", {}, event.currentTarget)}>
    <Plus /> New announcement
  </Button>;
}
