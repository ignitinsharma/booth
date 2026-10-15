import Link from "next/link";
import { CircleCheck, RotateCcw } from "lucide-react";
import { ConfirmButton } from "@/components/shared/ConfirmButton";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Textarea } from "@/components/ui/textarea";

type Props = {
  isOpen: boolean;
  reporterFirst: string;
  hasReporter: boolean;
  busy: boolean;
  // ask
  question: string;
  onQuestion: (v: string) => void;
  onAsk: (e: React.FormEvent) => void;
  askedThreadHref: string | null;
  // close
  note: string;
  onNote: (v: string) => void;
  canClose: boolean;
  onResolve: () => void;
  onDismiss: () => void;
  // closed
  closedLabel: string;
  closedBy: string | null;
  closed: string | null;
  resolutionNote: string;
  onReopen: () => void;
};

/** The leader's side of an issue: ask the reporter, close it with a note, or reopen it. */
export function IssueActions(p: Props) {
  if (!p.isOpen) {
    return (
      <Card>
        <CardHeader>
          <CardTitle>
            {p.closedLabel}
            {p.closedBy && <span className="text-sm font-normal text-ink-muted"> by {p.closedBy} · {p.closed}</span>}
          </CardTitle>
        </CardHeader>
        <CardContent className="flex flex-col gap-4">
          <p className="text-sm whitespace-pre-wrap text-ink">{p.resolutionNote || "—"}</p>
          <Button variant="outline" onClick={p.onReopen} disabled={p.busy} className="self-start">
            <RotateCcw /> Reopen issue
          </Button>
        </CardContent>
      </Card>
    );
  }

  return (
    <div className="flex flex-col gap-4">
      {p.hasReporter && (
        <Card>
          <CardHeader>
            <CardTitle>Ask {p.reporterFirst} for more</CardTitle>
          </CardHeader>
          <CardContent>
            <form onSubmit={p.onAsk} className="flex flex-col gap-3">
              <Textarea
                value={p.question}
                onChange={(e) => p.onQuestion(e.target.value)}
                placeholder="Could you share more information, ideally with a photo?"
                aria-label={`Question for ${p.reporterFirst}`}
                className="min-h-20"
              />
              <div className="flex flex-wrap items-center justify-end gap-3">
                {p.askedThreadHref && (
                  <p className="mr-auto flex items-center gap-1.5 text-sm text-data-green">
                    <CircleCheck size={16} strokeWidth={1.75} /> Question sent.{" "}
                    <Link href={p.askedThreadHref} className="underline underline-offset-4">
                      Open conversation
                    </Link>
                  </p>
                )}
                <Button type="submit" variant="outline" disabled={p.busy}>
                  Send question
                </Button>
              </div>
            </form>
          </CardContent>
        </Card>
      )}

      <Card>
        <CardHeader>
          <CardTitle>Close this issue</CardTitle>
        </CardHeader>
        <CardContent className="flex flex-col gap-3">
          <Textarea
            value={p.note}
            onChange={(e) => p.onNote(e.target.value)}
            placeholder="What was done? Required. It is logged and sent to the reporter."
            aria-label="Resolution note"
            className="min-h-20"
          />
          <div className="flex justify-end gap-2">
            <ConfirmButton
              title="Dismiss this issue?"
              description="Use this when no action is needed. Your note is sent to the reporter."
              confirmLabel="Dismiss"
              destructive
              onConfirm={p.onDismiss}
              disabled={!p.canClose}
              variant="ghost"
              size="default"
            >
              Dismiss
            </ConfirmButton>
            <Button onClick={p.onResolve} disabled={!p.canClose}>
              <CircleCheck /> Resolve
            </Button>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
