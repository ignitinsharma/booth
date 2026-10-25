"use client";

import { MessagesSquare, TriangleAlert } from "lucide-react";
import { PageHeader } from "@/components/layout/PageHeader";
import { ReportIssueButton } from "@/features/field/components/ReportIssueButton";
import { Card } from "@/components/ui/card";
import { cn } from "@/lib/utils";
import { useMessages } from "../hooks/useMessages";
import { InboxThreads } from "./InboxThreads";
import { StaffConversation } from "./StaffConversation";

export function MessagesScreen() {
  const m = useMessages();
  const hasThread = m.selectedId !== null;

  return (
    <div className="flex flex-col gap-6">
      <PageHeader
        eyebrow="Your conversations"
        title="Messages"
      />

      <Card size="sm" className="h-[calc(100dvh-15rem)] min-h-96 gap-0! py-0!">
        <div className="grid h-full min-h-0 grid-cols-1 lg:grid-cols-[20rem_minmax(0,1fr)]">
          <div className={cn("min-h-0 border-r border-border", hasThread && "hidden lg:block")}>
            <InboxThreads groups={m.groups} people={m.people} booths={m.booths} loading={m.threadsLoading}
              error={m.threadsError} opening={m.opening} canStart={m.canStart} onRetry={m.retryThreads}
              onOpen={m.open} onOpenPerson={m.openPerson} onOpenBooth={m.openBooth} onNewGroup={m.newGroup} />
          </div>
          <div className={cn("min-h-0", !hasThread && "hidden lg:block")}>
            {hasThread ? (
              <StaffConversation
                thread={m.thread}
                error={m.threadError}
                onRetryLoad={m.retryThread}
                pending={m.pending}
                onRetrySend={m.retry}
                onBack={() => m.open(null)}
                canSend={m.canSend && (m.thread?.kind !== "group" || m.thread.members.some((member) => member.id === m.currentUserId))}
                currentUserId={m.currentUserId}
                management={m.management}
                draft={m.draft}
                onDraft={m.setDraft}
                onKey={m.onComposerKey}
                onSubmit={m.submit}
                canSubmit={m.canSubmit}
                showBoothLink={!m.isField}
                headerAction={m.isField && m.thread ? (
                  <ReportIssueButton variant="ghost" size="sm" aria-label="Turn this into an issue report">
                    <TriangleAlert size={16} /> <span className="hidden sm:inline">Report issue</span>
                  </ReportIssueButton>
                ) : undefined}
              />
            ) : (
              <div className="flex h-full flex-col items-center justify-center gap-3 p-6 text-center">
                <span className="flex size-12 items-center justify-center rounded-lg bg-neutral-subtle text-text-subtle"><MessagesSquare size={22} /></span>
                <p className="text-sm text-text-subtle">{m.canStart ? "Pick a conversation, or start a new one." : "Pick a conversation to read or reply."}</p>
              </div>
            )}
          </div>
        </div>
      </Card>
    </div>
  );
}
