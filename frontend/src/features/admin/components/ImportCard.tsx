"use client";
import { FileUp, Loader2, Upload } from "lucide-react";
import Link from "next/link";
import { useEffect, useId } from "react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Label } from "@/components/ui/label";
import { ChoiceGroup } from "@/components/ui/choice-group";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Skeleton } from "@/components/ui/skeleton";
import { UPDATE_OPTIONS, useImport } from "../hooks/useImport";
import type { ImportKind } from "../types";
import { ImportResultCard } from "./ImportResultCard";

type Props = {
  kind: ImportKind;
  title: string;
  constituencyLabel: string;
  sample: string[];
  note?: string;
  constituencies: { id: number; name: string }[];
  optionsLoading: boolean;
  optionsError: string;
  onRetryOptions: () => void;
  onBusyChange: (kind: ImportKind, running: boolean) => void;
};

export function ImportCard({ kind, title, constituencyLabel, sample, note, constituencies, optionsLoading, optionsError, onRetryOptions, onBusyChange }: Props) {
  const i = useImport(kind, constituencies);
  const id = useId();
  useEffect(() => { onBusyChange(kind, i.isRunning); }, [onBusyChange, kind, i.isRunning]);
  return (
    <Card>
      <CardHeader>
        <CardTitle>{title}</CardTitle>
      </CardHeader>
      <CardContent>
        <form onSubmit={i.submit} noValidate aria-busy={i.isRunning} className="min-w-0">
          <fieldset disabled={i.isRunning} className="flex min-w-0 flex-col gap-5">
            <div className="flex flex-col gap-2">
              <Label htmlFor={`${id}-const`}>{constituencyLabel}</Label>
              {optionsLoading ? (
                <div aria-busy="true" aria-label="Loading constituency options" className="flex h-10 items-center justify-between rounded-lg border border-border bg-surface px-3">
                  <span role="status" className="sr-only">Loading constituency options</span>
                  <Skeleton aria-hidden="true" className="h-4 w-32" />
                  <Skeleton aria-hidden="true" className="size-4" />
                </div>
              ) : (
                <Select items={i.constituencyItems} value={i.constituency} onValueChange={(v) => i.setConstituency(v as string | null)} disabled={!!optionsError || constituencies.length === 0}>
                  <SelectTrigger id={`${id}-const`} className="w-full">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {i.constituencyItems.map((o) => (
                      <SelectItem key={o.value} value={o.value}>
                        {o.label}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              )}
              {optionsError && <p role="alert" className="text-xs text-danger">Couldn&apos;t load constituencies. <Button type="button" variant="link" size="xs" onClick={onRetryOptions}>Try again</Button></p>}
              {!optionsLoading && !optionsError && constituencies.length === 0 && <p className="text-xs text-text-subtle">Add a constituency first. <Button type="button" variant="link" size="xs" nativeButton={false} render={<Link href="/admin" />}>Go to Organisation</Button></p>}
            </div>

            <div className="flex flex-col gap-2">
              <span className="text-sm font-medium text-text">File</span>
              <div className="flex min-w-0 items-center gap-3">
                <Button variant="outline" nativeButton={false} render={<label htmlFor={`${id}-file`} />} className="shrink-0 cursor-pointer">
                  <FileUp /> Choose file
                </Button>
                <span className="min-w-0 truncate text-sm text-text-subtle">{i.fileName || "No file chosen"}</span>
                <input
                  id={`${id}-file`}
                  type="file"
                  accept=".csv,.xlsx,text/csv,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"
                  className="sr-only"
                  onChange={(e) => i.setFile(e.target.files?.[0] ?? null)}
                />
              </div>
              <p className="text-xs text-text-subtle">Supported file types: .csv and .xlsx</p>
              {i.fileError && <p role="alert" className="text-sm text-danger">{i.fileError}</p>}
            </div>

            {kind === "booths" && (
              <div className="flex flex-col gap-2">
                <span className="text-sm font-medium text-text">Update booths that already exist</span>
                <ChoiceGroup label="Update booths that already exist" items={UPDATE_OPTIONS} value={i.update} onChange={i.setUpdate} />
              </div>
            )}

            <div className="flex flex-col gap-1.5">
              <span className="text-xs text-text-subtle">Columns, with an example row</span>
              <pre className="overflow-x-auto rounded-md bg-neutral-subtle px-4 py-3 font-mono text-xs leading-6 text-text">{sample.join("\n")}</pre>
              {note && <p className="text-xs text-text-subtle">{note}</p>}
            </div>

            {i.runError && <p role="alert" className="text-sm text-danger">{i.runError}</p>}
            <Button type="submit" className="self-start" disabled={!i.canRun}>
              {i.isRunning ? <Loader2 className="animate-spin" /> : <Upload />}
              {i.isRunning ? "Importing…" : "Run import"}
            </Button>

            {i.result && (
              <ImportResultCard
                ok={i.result.ok}
                title={i.result.title}
                counts={i.result.counts}
                errors={i.result.errors}
                moreErrors={i.result.moreErrors}
                credentials={i.result.credentials}
                copied={i.copied}
                onCopy={i.copyPasswords}
              />
            )}
          </fieldset>
        </form>
      </CardContent>
    </Card>
  );
}
