"use client";
import { useRouter } from "next/navigation";
import { Popover, PopoverContent, PopoverTitle } from "@/components/ui/popover";
import { ThreadList } from "@/features/messages";
import { useFieldInbox } from "../hooks/useFieldMessages";

type Props = {
  /** The nav item that was clicked; the panel opens beside it. */
  anchor: HTMLElement | null;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  /** Unread messages, from the same badge the nav shows. */
  unread: number;
};

/** Conversations in a popover: the field app has no inbox page, so this is the whole list. */
export function MessagesPanel({ anchor, open, onOpenChange, unread }: Props) {
  const router = useRouter();
  const openThread = (id: number) => {
    onOpenChange(false);
    router.push(`/user/messages/${id}`);
  };
  return (
    <Popover open={open} onOpenChange={onOpenChange}>
      <PopoverContent anchor={anchor} className="w-[min(20rem,calc(100vw-1rem))] p-0">
        <div className="flex items-center justify-between gap-2 border-b border-border px-3 py-2">
          <PopoverTitle className="text-sm font-semibold text-text">Messages</PopoverTitle>
          {unread > 0 && (
            <span className="rounded-full bg-danger-subtle px-1.5 text-xs leading-5 font-semibold tabular-nums text-danger-subtle-text">
              {unread} unread
            </span>
          )}
        </div>
        {/* the query lives inside the popup: it polls while open, and the shell prefetched the first load */}
        <ThreadListBody onOpen={openThread} />
      </PopoverContent>
    </Popover>
  );
}

function ThreadListBody({ onOpen }: { onOpen: (id: number) => void }) {
  const m = useFieldInbox();
  // unread first (Slack/GitHub style); the API's newest-first order stays inside each group
  const threads = [...m.threads].sort((a, b) => Number(b.unread > 0) - Number(a.unread > 0));
  return (
    <div className="max-h-[min(24rem,60vh)] overflow-y-auto overscroll-contain">
      <ThreadList threads={threads} loading={m.loading} error={m.error} onRetry={m.retry} onOpen={onOpen} />
    </div>
  );
}
