"use client";
import { useState, type FormEvent } from "react";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";

export function ResolveDialog({ onClose, onResolve, busy }: { onClose: () => void; onResolve: (note: string) => void; busy: boolean }) {
  const [note, setNote] = useState("");
  const submit = (event: FormEvent) => { event.preventDefault(); if (note.trim()) onResolve(note.trim()); };
  return <Dialog open onOpenChange={(open) => { if (!open && !busy) onClose(); }}>
    <DialogContent size="sm" className="rounded-xl shadow-none">
      <DialogHeader><DialogTitle>Resolve issue</DialogTitle><DialogDescription>Describe what was done. The note is sent to the reporter.</DialogDescription></DialogHeader>
      <form onSubmit={submit} className="space-y-4">
        <div className="space-y-2"><Label htmlFor="board-resolution-note">Resolution note</Label><Textarea id="board-resolution-note" autoFocus value={note} onChange={(event) => setNote(event.target.value)} required /></div>
        <DialogFooter><Button type="button" variant="outline" onClick={onClose} disabled={busy}>Cancel</Button><Button type="submit" disabled={busy || !note.trim()}>Resolve</Button></DialogFooter>
      </form>
    </DialogContent>
  </Dialog>;
}
