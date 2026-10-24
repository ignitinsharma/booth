"use client";
import { Loader2, SendHorizontal } from "lucide-react";
import { BoothChipPicker } from "@/components/shared/BoothChipPicker";
import { BoothSelectionSkeleton, RecipientSelectSkeleton } from "@/components/shared/SelectionSkeletons";
import { ConfirmButton } from "@/components/shared/ConfirmButton";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { ChoiceGroup } from "@/components/ui/choice-group";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { Skeleton } from "@/components/ui/skeleton";
import { AUDIENCES, type useNewMessage } from "../hooks/useNewMessage";

type Props = { m: ReturnType<typeof useNewMessage> };

/** New-message composer; state lives in useNewMessage. */
export function NewMessageForm({ m }: Props) {
  const f = m.fields;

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
          {m.isLoading && f.to === "everyone" && <div role="status" aria-label="Loading available recipients" aria-busy="true"><Skeleton aria-hidden="true" className="h-3 w-36" /></div>}
          {m.loadError && <p role="alert" className="text-xs text-danger">Couldn&apos;t load recipients. <Button type="button" variant="link" size="xs" onClick={m.retry}>Try again</Button></p>}
          {m.noTargets && <p className="text-xs text-text-subtle">No booths or people to message yet.</p>}
        </div>

        {f.to === "person" && (
          <div className="flex flex-col gap-2">
            <Label htmlFor="person">Person</Label>
            {m.isLoading ? <RecipientSelectSkeleton label="Loading available people" /> : <Select items={m.personItems} value={f.personId} onValueChange={(v) => m.setPerson(v as string | null)} disabled={m.isSending || !!m.loadError}>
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
            </Select>}
          </div>
        )}

        {f.to === "booth" && (
          <div className="flex flex-col gap-2">
            <Label htmlFor="booth">Booth</Label>
            {m.isLoading ? <RecipientSelectSkeleton label="Loading available booths" /> : <Select items={m.boothItems} value={f.boothId} onValueChange={(v) => m.setBooth(v as string | null)} disabled={m.isSending || !!m.loadError}>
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
            </Select>}
          </div>
        )}

        {f.to === "several" && m.isLoading && <BoothSelectionSkeleton />}
        {f.to === "several" && !m.isLoading && !m.loadError && (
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
