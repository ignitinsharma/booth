"use client";

import Link from "next/link";
import { ArrowLeft, ArrowUpRight, Loader2, SendHorizontal, X } from "lucide-react";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Popover, PopoverContent, PopoverTitle, PopoverTrigger } from "@/components/ui/popover";
import { SkeletonLine } from "@/components/skeleton/SkeletonLine";
import { SkeletonList } from "@/components/skeleton/SkeletonList";
import { ConstituencyPicker } from "@/features/admin/components/ConstituencyPicker";
import { initials } from "../chat-format";
import type { Thread } from "../types";
import type { useMessages } from "../hooks/useMessages";
import { MessageList } from "./MessageList";

type Pending = { key: number; body: string; failed: boolean; queued?: boolean };
type Props = {
  thread: Thread | undefined;
  error: string;
  onRetryLoad: () => void;
  pending: Pending[];
  onRetrySend: (key: number) => void;
  onBack: () => void;
  canSend: boolean;
  currentUserId?: number;
  management: ReturnType<typeof useMessages>["management"];
  draft: string;
  onDraft: (value: string) => void;
  onKey: (event: React.KeyboardEvent) => void;
  onSubmit: (event: React.FormEvent) => void;
  canSubmit: boolean;
  showBoothLink: boolean;
  headerAction?: React.ReactNode;
};

export function StaffConversation(p: Props) {
  return (
    <div className="flex h-full min-h-0 flex-col bg-surface">
      <div className="flex shrink-0 items-center gap-3 border-b border-border bg-surface px-4 py-3">
        <Button type="button" variant="ghost" size="icon" aria-label="Back to conversations" onClick={p.onBack} className="-ml-2 lg:hidden"><ArrowLeft size={20} /></Button>
        {p.thread ? (
          <>
            <Avatar size="lg"><AvatarFallback className="bg-neutral-subtle text-text">{initials(p.thread.title)}</AvatarFallback></Avatar>
            <div className="min-w-0 flex-1">
              <p className="truncate text-sm font-semibold text-text">{p.thread.title}</p>
              <p className="truncate text-xs text-text-subtle">{p.thread.kind === "direct" ? p.thread.search_phone ?? p.thread.subtitle : `${p.thread.member_count} members`}</p>
            </div>
            {p.thread.kind !== "direct" && <Popover>
              <PopoverTrigger render={<Button type="button" variant="outline" size="sm">Members</Button>} />
              <PopoverContent className="w-80 max-w-[calc(100vw-2rem)] rounded-xl border-border bg-surface p-3 text-text shadow-none">
                <PopoverTitle className="mb-2 text-sm font-semibold">Members</PopoverTitle>
                {p.thread.kind === "group" && <p className="mb-2 text-xs text-text-subtle">
                  {p.thread.can_manage ? "You can manage this group." : "The creator and organisation admins manage this group."}
                </p>}
                {p.thread.kind === "group" && p.thread.can_manage && p.management.mode === "rename" && <form
                  onSubmit={(event) => { event.preventDefault(); p.management.saveName(); }} className="mb-3 space-y-2 border-b border-border pb-3">
                  <Label htmlFor="group-rename">Group name</Label>
                  <Input id="group-rename" value={p.management.name} onChange={(event) => p.management.setName(event.target.value)} maxLength={60} autoFocus />
                  <div className="flex justify-end gap-2">
                    <Button type="button" variant="ghost" size="sm" onClick={p.management.cancel}>Cancel</Button>
                    <Button type="submit" size="sm" disabled={!p.management.name.trim() || p.management.busy}>Save</Button>
                  </div>
                </form>}
                {p.thread.kind === "group" && p.thread.can_manage && p.management.mode === "add" && <div className="mb-3 space-y-2 border-b border-border pb-3">
                  <Label htmlFor="group-member-search">Add people · {p.management.selected.length} selected</Label>
                  <Input id="group-member-search" value={p.management.search} onChange={(event) => p.management.setSearch(event.target.value)} placeholder="Search people" autoFocus />
                  {p.management.directoryLoading ? <SkeletonList count={3} /> : p.management.directoryError ? <p role="alert" className="text-sm text-danger">
                    Couldn&apos;t load people. <Button type="button" variant="link" size="xs" onClick={p.management.retryDirectory}>Try again</Button>
                  </p> : p.management.filtered.length ? <div className="max-h-40 overflow-y-auto rounded-lg border border-border p-2">
                    <ConstituencyPicker constituencies={p.management.filtered.map((person) => ({ id: person.id, name: person.name }))}
                      selected={p.management.selected} onToggle={p.management.toggle} />
                  </div> : <p className="text-xs text-text-subtle">No people available.</p>}
                  {p.management.chosen.length > 0 && <div className="flex flex-wrap gap-2" aria-label="Selected people">
                    {p.management.chosen.map((person) => <Badge key={person.id} variant="outline" className="gap-1 rounded-full border-border bg-surface text-text">
                      {person.name}<button type="button" aria-label={`Remove ${person.name} from selection`} onClick={() => p.management.toggle(person.id)}
                        className="rounded-full focus-visible:outline-2 focus-visible:outline-focus"><X size={12} /></button>
                    </Badge>)}
                  </div>}
                  <div className="flex justify-end gap-2">
                    <Button type="button" variant="ghost" size="sm" onClick={p.management.cancel}>Cancel</Button>
                    <Button type="button" size="sm" onClick={p.management.saveMembers} disabled={!p.management.selected.length || p.management.busy}>Add people</Button>
                  </div>
                </div>}
                {p.thread.kind === "group" && p.thread.can_manage && p.management.mode === "list" && <div className="mb-2 flex gap-2">
                  <Button type="button" variant="outline" size="sm" onClick={p.management.beginRename}>Rename</Button>
                  <Button type="button" variant="outline" size="sm" onClick={p.management.beginAdd}>Add people</Button>
                </div>}
                <ul className="max-h-64 overflow-y-auto">
                  {p.thread.members.map((member) => <li key={member.id} className="border-t border-border py-2 text-sm">
                    <div className="flex items-center justify-between gap-2">
                      <span className="min-w-0 truncate">{member.name}</span>
                      <span className="flex shrink-0 items-center gap-1"><span className="text-xs text-text-subtle">{member.role}</span>
                        {p.thread?.kind === "group" && p.thread.can_manage && member.id !== p.currentUserId && <Button type="button" variant="ghost" size="icon"
                          className="size-6" aria-label={`Remove ${member.name}`} onClick={() => p.management.setConfirmMemberId(member.id)}><X size={14} /></Button>}
                      </span>
                    </div>
                    {p.management.confirmMemberId === member.id && p.thread?.kind === "group" && <div className="mt-2 flex items-center justify-between gap-2 text-xs text-text-subtle">
                      <span>Remove {member.name}?</span><span className="flex gap-1">
                        <Button type="button" variant="ghost" size="xs" onClick={() => p.management.setConfirmMemberId(null)}>Cancel</Button>
                        <Button type="button" variant="destructive" size="xs" disabled={p.management.busy} onClick={() => p.management.remove(member.id)}>Remove</Button>
                      </span>
                    </div>}
                  </li>)}
                </ul>
                {p.thread.kind === "group" && p.thread.members.some((member) => member.id === p.currentUserId) && <div className="border-t border-border pt-2">
                  {p.management.confirmLeave ? <div className="flex items-center justify-between gap-2 text-xs text-text-subtle">
                    <span>Leave this group?</span><span className="flex gap-1">
                      <Button type="button" variant="ghost" size="xs" onClick={() => p.management.setConfirmLeave(false)}>Cancel</Button>
                      <Button type="button" variant="destructive" size="xs" disabled={p.management.busy} onClick={() => p.management.remove(p.currentUserId!)}>Leave</Button>
                    </span>
                  </div> : <Button type="button" variant="ghost" size="sm" onClick={() => p.management.setConfirmLeave(true)}>Leave group</Button>}
                </div>}
                {p.management.busy && <p className="mt-2 flex items-center gap-1 text-xs text-text-subtle"><Loader2 size={12} className="animate-spin" /> Updating…</p>}
              </PopoverContent>
            </Popover>}
            {p.showBoothLink && p.thread.booth_id && (
              <Button variant="outline" size="sm" nativeButton={false} render={<Link href={`/booths/${p.thread.booth_id}`} />}>
                Open booth <ArrowUpRight size={16} />
              </Button>
            )}
            {p.headerAction}
          </>
        ) : (
          <div className="min-w-0 flex-1 space-y-2"><SkeletonLine className="h-4 w-40" /><SkeletonLine className="h-3 w-24" /></div>
        )}
      </div>

      {p.error ? (
        <div className="flex min-h-0 flex-1 flex-col items-center justify-center gap-2 bg-chat-canvas text-sm">
          <p>Couldn&apos;t load this conversation</p>
          <Button type="button" variant="outline" onClick={p.onRetryLoad}>Try again</Button>
        </div>
      ) : p.thread ? (
        <MessageList thread={p.thread} pending={p.pending} currentUserId={p.currentUserId} onRetry={p.onRetrySend} />
      ) : <div className="min-h-0 flex-1 bg-chat-canvas" />}

      {p.canSend && (
        <form onSubmit={p.onSubmit} className="flex shrink-0 items-end gap-2 border-t border-border bg-surface p-3">
          <Textarea
            value={p.draft}
            onChange={(event) => p.onDraft(event.target.value)}
            onKeyDown={p.onKey}
            placeholder="Type a message…"
            aria-label="Message"
            rows={1}
            disabled={!!p.error}
            className="field-sizing-content min-h-10 max-h-[8.5rem] overflow-y-auto rounded-lg px-3 py-2 text-base lg:text-sm"
          />
          <Button type="submit" size="icon" aria-label="Send" disabled={!p.canSubmit || !!p.error} className="size-10 shrink-0 rounded-full">
            <SendHorizontal size={18} />
          </Button>
        </form>
      )}
    </div>
  );
}
