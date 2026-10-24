"use client";
import { Check, CloudOff, Minus, ShieldAlert } from "lucide-react";
import { PageHeader } from "@/components/layout/PageHeader";
import { EmptyState } from "@/components/shared/EmptyState";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { type Grant, usePermissions } from "../hooks/usePermissions";

function GrantCell({ kind, text }: Grant) {
  if (kind === "yes") return <Check size={18} strokeWidth={2} className="text-success" aria-label="Yes" />;
  if (kind === "no") return <Minus size={18} strokeWidth={1.75} className="text-text-subtlest" aria-label="No" />;
  return <span className="rounded-sm bg-neutral-subtle px-1.5 py-0.5 text-xs font-medium text-text">{text}</span>;
}

export function PermissionsScreen() {
  const p = usePermissions();
  return (
    <div className="flex flex-col gap-6">
      <PageHeader eyebrow="Generated from the code that enforces it" title="Permissions" />

      {p.isForbidden ? (
        <EmptyState icon={ShieldAlert} title="Admins only" message="Ask an admin if you think your access is wrong." />
      ) : p.error ? (
        <EmptyState icon={CloudOff} title="Couldn't load permissions" message={p.error} action={<Button variant="outline" onClick={p.retry}>Try again</Button>} />
      ) : p.isLoading ? (
        <div aria-busy="true" aria-label="Loading permissions">
          <p role="status" className="sr-only">Loading permissions</p>
          <Card size="sm" className="hidden md:flex" aria-hidden="true">
            <CardContent className="px-2">
              <div className="grid grid-cols-[minmax(0,1fr)_repeat(3,12rem)] gap-4 px-3 pb-2">
                {["w-20", "w-12", "w-20", "w-24"].map((width, i) => <Skeleton key={i} className={`h-3 ${width}`} />)}
              </div>
              {Array.from({ length: 10 }, (_, i) => (
                <div key={i} className="grid grid-cols-[minmax(0,1fr)_repeat(3,12rem)] items-center gap-4 px-3 py-3">
                  <Skeleton className="h-4 w-40 max-w-full" />
                  {[0, 1, 2].map((role) => <Skeleton key={role} className="h-4 w-14" />)}
                </div>
              ))}
            </CardContent>
          </Card>
          <div className="flex flex-col gap-3 md:hidden" aria-hidden="true">
            {Array.from({ length: 5 }, (_, i) => (
              <Card key={i} size="sm" className="gap-2 px-4">
                <Skeleton className="h-4 w-40 max-w-full" />
                <div className="flex flex-col gap-1.5">
                  {[0, 1, 2].map((role) => (
                    <div key={role} className="flex items-center justify-between gap-3">
                      <Skeleton className="h-4 w-20" />
                      <Skeleton className="h-4 w-12" />
                    </div>
                  ))}
                </div>
              </Card>
            ))}
          </div>
        </div>
      ) : (
        <>
          {/* md and up: a real capability × role table */}
          <Card size="sm" className="hidden md:flex">
            <CardContent className="px-2">
              <table className="w-full text-sm">
                <thead>
                  <tr className="text-xs text-text-subtlest">
                    <th className="px-3 pb-2 text-left font-medium">Capability</th>
                    {p.roles.map((r) => (
                      <th key={r.key} className="w-48 px-3 pb-2 text-left font-medium">{r.label}</th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {p.rows.map((row) => (
                    <tr key={row.key} className="transition-colors hover:bg-surface-hover">
                      <th scope="row" className="rounded-l-md px-3 py-3 text-left font-medium text-text">{row.label}</th>
                      {row.cells.map((c, i) => (
                        <td key={c.role} className={i === row.cells.length - 1 ? "rounded-r-md px-3 py-3" : "px-3 py-3"}>
                          <GrantCell kind={c.kind} text={c.text} />
                        </td>
                      ))}
                    </tr>
                  ))}
                </tbody>
              </table>
            </CardContent>
          </Card>

          {/* phones: one small card per capability */}
          <ul className="flex flex-col gap-3 md:hidden">
            {p.rows.map((row) => (
              <li key={row.key}>
                <Card size="sm" className="gap-2 px-4">
                  <p className="text-sm font-medium text-text">{row.label}</p>
                  <dl className="flex flex-col gap-1.5">
                    {row.cells.map((c) => (
                      <div key={c.role} className="flex items-center justify-between gap-3 text-sm">
                        <dt className="text-text-subtle">{c.roleLabel}</dt>
                        <dd>
                          <GrantCell kind={c.kind} text={c.text} />
                        </dd>
                      </div>
                    ))}
                  </dl>
                </Card>
              </li>
            ))}
          </ul>
        </>
      )}
    </div>
  );
}
