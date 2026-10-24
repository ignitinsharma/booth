"use client";
import { ArrowLeft, SearchX, TriangleAlert } from "lucide-react";
import { EmptyState } from "@/components/shared/EmptyState";
import { Card } from "@/components/ui/card";
import { SkeletonConversation } from "@/components/skeleton/SkeletonConversation";
import { SkeletonRegion } from "@/components/skeleton/SkeletonRegion";
import { Conversation } from "@/features/messages/components/Conversation";
import { ReportIssueButton } from "./ReportIssueButton";
import { useFieldThread } from "../hooks/useFieldMessages";

export function FieldThreadScreen() {
  const t = useFieldThread();
  if (t.notFound) {
    return (
      <div className="flex flex-col gap-4">
        <button type="button" onClick={t.back} className="inline-flex w-fit items-center gap-1.5 rounded-md text-sm text-text-subtle hover:text-text">
          <ArrowLeft size={16} strokeWidth={1.75} /> Back
        </button>
        <EmptyState icon={SearchX} title="Conversation not found" message="It may belong to a booth you no longer cover." />
      </div>
    );
  }
  return (
    <div className="flex flex-col gap-3">
      {/* fills the space between the top bar and the tab bar, so the message box stays in view */}
      <Card size="sm" className="h-[calc(100dvh-13rem)] min-h-80 gap-0 py-0">
        {t.threadLoading ? (
          <SkeletonRegion label="Loading conversation" className="h-full">
            <SkeletonConversation />
          </SkeletonRegion>
        ) : (
        <Conversation
          thread={t.thread}
          error={t.threadError}
          onRetryLoad={t.retryThread}
          pending={t.pending}
          onRetrySend={t.retry}
          onBack={t.back}
          canSend
          draft={t.draft}
          onDraft={t.setDraft}
          onKey={t.onComposerKey}
          onSubmit={t.submit}
          canSubmit={t.canSubmit}
          boothLink={false}
          alwaysShowBack
        />
        )}
      </Card>
      <ReportIssueButton variant="ghost" className="self-center">
        <TriangleAlert /> Turn this into an issue report
      </ReportIssueButton>
    </div>
  );
}
