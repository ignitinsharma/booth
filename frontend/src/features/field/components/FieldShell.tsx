"use client";
import Image from "next/image";
import Link from "next/link";
import { Skeleton } from "@/components/ui/skeleton";
import { TabBar, TabBarItem } from "@/components/layout/TabBar";
import { useFieldShell } from "../hooks/useFieldShell";

/** Phone-first frame for the field app: white top bar, content column, tab bar. On a laptop it stays phone-width. */
export function FieldShell({ children }: { children: React.ReactNode }) {
  const s = useFieldShell();
  return (
    <div className="flex min-h-dvh justify-center bg-page">
      <div className="flex w-full max-w-md flex-col bg-page md:border-x md:border-border">
        <header className="sticky top-0 z-30 flex h-14 items-center gap-2 border-b border-border bg-surface px-4">
          <Link href="/m" className="flex items-center gap-2 rounded-md p-1 hover:bg-surface-hover focus-visible:outline-2 focus-visible:outline-focus">
            <Image src="/icon.svg" alt="" width={28} height={28} className="rounded-md" loading="eager" />
            <span className="text-base font-semibold text-text">BoothOps</span>
          </Link>
          <span className="ml-auto text-xs text-text-subtle">{s.ready ? s.covers : <Skeleton className="h-3 w-24" />}</span>
        </header>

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
