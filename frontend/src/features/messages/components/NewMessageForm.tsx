"use client";
import { Loader2, SendHorizontal, UsersRound } from "lucide-react";
import { EmptyCard } from "@/components/shared/EmptyCard";
import { BoothChipPicker } from "@/components/shared/BoothChipPicker";
import { ConfirmButton } from "@/components/shared/ConfirmButton";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { ChoiceGroup } from "@/components/ui/choice-group";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Skeleton } from "@/components/ui/skeleton";
import { Textarea } from "@/components/ui/textarea";
import { AUDIENCES, type useNewMessage } from "../hooks/useNewMessage";

type Props = { m: ReturnType<typeof useNewMessage> };

function NewMessageSkeleton() {
  return (
    <div aria-busy aria-label="Loading form" className="flex flex-col gap-5">
      <div className="flex flex-col gap-2">
        <Skeleton className="h-4 w-20 rounded-md" />
        <Skeleton className="h-9 w-full max-w-md rounded-md" />
      </div>
      <div className="flex flex-col gap-2">
        <Skeleton className="h-4 w-24 rounded-md" />
        <Skeleton className="h-12 rounded-md" />
      </div>
      <div className="flex flex-col gap-2">
        <Skeleton className="h-4 w-24 rounded-md" />
        <Skeleton className="h-28 rounded-md" />
      </div>
      <div className="flex justify-end gap-3">
        <Skeleton className="h-10 w-24 rounded-md" />
        <Skeleton className="h-10 w-28 rounded-md" />
      </div>
    </div>
  );
}

/** The new-message composer, shared by the /messages/new page and the modal. JSX only; state lives in useNewMessage. */
export function NewMessageForm({ m }: Props) {
  const f = m.fields;

  if (m.loadError) {
    return (
      <div className="flex flex-col items-start gap-3 py-4">
        <p className="text-sm font-medium text-text">Couldn&apos;t load your booths and people</p>
        <p className="text-sm text-text-subtle">{m.loadError}</p>
        <Button variant="outline" onClick={m.retry}>
          Try again
        </Button>
      </div>
    );
  }
  if (m.isLoading) return <NewMessageSkeleton />;
  if (m.noTargets) return <EmptyCard icon={UsersRound}>You have no booths or people to message yet.</EmptyCard>;

  const sendButton = (
    <>
      {m.isSending ? <Loader2 className="animate-spin" /> : <SendHorizontal />}
      {m.isSending ? "Sending…" : "Send"}
    </>
  );

  return (
    <form className="min-w-0" onSubmit={m.submit} noValidate aria-busy={m.isSending}>
      <fieldset disabled={m.isSending} className="flex min-w-0 flex-col gap-5">
        <div className="flex flex-col gap-2">
          <span className="text-sm font-medium text-text">Send to</span>
          <ChoiceGroup label="Send to" items={AUDIENCES} value={f.to} onChange={m.setTo} />
        </div>

        {f.to === "person" && (
          <div className="flex flex-col gap-2">
            <Label htmlFor="person">Person</Label>
            <Select items={m.personItems} value={f.personId} onValueChange={(v) => m.setPerson(v as string | null)} disabled={m.isSending}>
              <SelectTrigger id="person" className="w-full">
                <SelectValue placeholder="Choose a person" />
              </SelectTrigger>
              <SelectContent>
                {m.personItems.map((o) => (
                  <SelectItem key={o.value} value={o.value}>
                    {o.label}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
        )}

        {f.to === "booth" && (
          <div className="flex flex-col gap-2">
            <Label htmlFor="booth">Booth</Label>
            <Select items={m.boothItems} value={f.boothId} onValueChange={(v) => m.setBooth(v as string | null)} disabled={m.isSending}>
              <SelectTrigger id="booth" className="w-full">
                <SelectValue placeholder="Choose a booth" />
              </SelectTrigger>
              <SelectContent>
                {m.boothItems.map((o) => (
                  <SelectItem key={o.value} value={o.value}>
                    {o.label}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
        )}

        {f.to === "several" && (
          <BoothChipPicker
            booths={m.chipBooths}
            summary={m.selectedSummary}
            onToggle={m.toggleBooth}
            shortcuts={[
              { label: "Select all", onClick: m.selectAll },
              { label: "Clear", onClick: m.clearBooths },
            ]}
          />
        )}

        <div className="flex flex-col gap-2">
          <Label htmlFor="body">Message</Label>
          <Textarea id="body" value={f.body} onChange={(e) => m.setBody(e.target.value)} placeholder="Write your message…" autoFocus />
        </div>

        <div className="flex flex-col-reverse items-stretch gap-3 sm:flex-row sm:items-center sm:justify-end">
          <p className="text-sm text-text-subtle sm:mr-auto">
            {m.sendError ? <span role="alert" className="text-danger">{m.sendError}</span> : m.summary}
          </p>
          <Button type="button" variant="ghost" onClick={m.cancel}>
            Cancel
          </Button>
          {m.isEveryone ? (
            <ConfirmButton
              title="Send to every booth team?"
              description={`${m.summary}. Everyone assigned to those booths sees it straight away.`}
              confirmLabel="Send to everyone"
              onConfirm={m.send}
              disabled={!m.canSend}
              variant="default"
              size="default"
            >
              {sendButton}
            </ConfirmButton>
          ) : (
            <Button type="submit" disabled={!m.canSend}>
              {sendButton}
            </Button>
          )}
        </div>
      </fieldset>
    </form>
  );
}
