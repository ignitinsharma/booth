"use client";
import { MessagesSquare, PenSquare } from "lucide-react";
import { PageHeader } from "@/components/layout/PageHeader";
import { SkeletonConversation } from "@/components/skeleton/SkeletonConversation";
import { SkeletonRegion } from "@/components/skeleton/SkeletonRegion";
import { NewMessageButton } from "./NewMessageButton";
import { Card } from "@/components/ui/card";
import { cn } from "@/lib/utils";
import { useMessages } from "../hooks/useMessages";
import { Conversation } from "./Conversation";
import { ThreadList } from "./ThreadList";

export function MessagesScreen() {
  const m = useMessages();
  const hasThread = m.selectedId !== null;

  return (
    <div className="flex flex-col gap-6">
      <PageHeader
        eyebrow="One person, one booth team, or many booths at once"
        title="Messages"
        actions={
          m.canSend && (
            <NewMessageButton>
              <PenSquare /> New message
            </NewMessageButton>
          )
        }
      />

      {/* desktop: list + conversation side by side; phone: one at a time */}
      <div className="grid h-[calc(100dvh-15rem)] min-h-96 grid-cols-1 gap-4 lg:grid-cols-[20rem_minmax(0,1fr)]">
        <Card size="sm" className={cn("min-h-0 overflow-y-auto py-0", !m.threadsLoading && !m.threadsError && m.threads.length === 0 && "justify-center px-6", hasThread && "hidden lg:flex")}>
          <ThreadList threads={m.threads} loading={m.threadsLoading} error={m.threadsError} onRetry={m.retryThreads} onOpen={m.open} />
        </Card>

        <Card size="sm" className={cn("min-h-0 gap-0 py-0", !hasThread && "hidden lg:flex")}>
          {hasThread ? (
            m.threadLoading ? (
              <SkeletonRegion label="Loading conversation" className="h-full">
                <SkeletonConversation />
              </SkeletonRegion>
            ) : (
            <Conversation
              thread={m.thread}
              error={m.threadError}
              onRetryLoad={m.retryThread}
              pending={m.pending}
              onRetrySend={m.retry}
              onBack={() => m.open(null)}
              canSend={m.canSend}
              draft={m.draft}
              onDraft={m.setDraft}
              onKey={m.onComposerKey}
              onSubmit={m.submit}
              canSubmit={m.canSubmit}
            />
            )
          ) : (
            <div className="m-auto flex flex-col items-center gap-3 p-6 text-center">
              <span className="flex size-12 items-center justify-center rounded-md bg-neutral-subtle text-text-subtle">
                <MessagesSquare size={22} strokeWidth={1.75} />
              </span>
              <p className="text-sm text-text-subtle">Pick a conversation, or start a new one.</p>
            </div>
          )}
        </Card>
      </div>
    </div>
  );
}
