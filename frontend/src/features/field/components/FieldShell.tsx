"use client";
import Image from "next/image";
import Link from "next/link";
import { WifiOff } from "lucide-react";
import { Skeleton } from "@/components/ui/skeleton";
import { TabBar, TabBarItem } from "@/components/layout/TabBar";
import { useFieldShell } from "../hooks/useFieldShell";
import { useAutoFlush } from "../offline/useOfflineQueue";
import { useServiceWorker } from "../offline/useServiceWorker";

/** Phone-first frame for the field app: white top bar, content column, tab bar. On a laptop it stays phone-width. */
export function FieldShell({ children }: { children: React.ReactNode }) {
  const s = useFieldShell();
  useServiceWorker();
  const q = useAutoFlush(); // sends anything saved offline as soon as there is signal
  return (
    <div className="flex min-h-dvh justify-center bg-page">
      <div className="flex w-full max-w-md flex-col bg-page md:border-x md:border-border">
        <header className="sticky top-0 z-30 flex h-14 items-center gap-2 border-b border-border bg-surface px-4">
          <Link href="/user" className="flex items-center gap-2 rounded-md p-1 hover:bg-surface-hover focus-visible:outline-2 focus-visible:outline-focus">
            <Image src="/icon.svg" alt="" width={28} height={28} className="rounded-md" loading="eager" />
            <span className="text-base font-semibold text-text">BoothOps</span>
          </Link>
          <span className="ml-auto text-xs text-text-subtle">{s.ready ? s.covers : <Skeleton className="h-3 w-24" />}</span>
        </header>
        {!q.isOnline && (
          <p role="status" className="sticky top-14 z-20 flex items-center gap-2 border-b border-warning bg-warning-subtle px-4 py-2 text-xs font-medium text-warning-subtle-text">
            <WifiOff size={14} strokeWidth={2} className="shrink-0" /> No signal. Forms are saved on your phone and sent later.
          </p>
        )}
        {q.isOnline && q.items.length > 0 && (
          <p role="status" className="sticky top-14 z-20 border-b border-border bg-info-subtle px-4 py-2 text-xs font-medium text-info-subtle-text">
            {q.sending ? "Sending what you saved offline…" : `${q.items.length} saved ${q.items.length === 1 ? "item" : "items"} waiting to send`}
          </p>
        )}

        <main className="flex-1 px-4 pt-4 pb-24">{s.ready ? children : null}</main>

        <TabBar label="Field app" className="mx-auto max-w-md md:border-x">
          {s.tabs.map((t) => (
            <TabBarItem key={t.href} href={t.href} label={t.label} icon={t.icon} active={t.active} count={t.count} />
          ))}
        </TabBar>
      </div>
    </div>
  );
}
