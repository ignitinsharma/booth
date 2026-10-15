"use client";
import Image from "next/image";
import Link from "next/link";
import { Skeleton } from "@/components/ui/skeleton";
import { cn } from "@/lib/utils";
import { useFieldShell } from "../hooks/useFieldShell";

/** Phone-first frame for the field app: slim top bar, content column, tab bar. On a laptop it stays phone-width. */
export function FieldShell({ children }: { children: React.ReactNode }) {
  const s = useFieldShell();
  return (
    <div className="mx-auto flex min-h-dvh w-full max-w-md flex-col bg-canvas md:my-6 md:min-h-[calc(100dvh-3rem)] md:rounded-shell md:shadow-pop">
      <header className="flex items-center gap-3 px-4 py-3">
        <Link href="/m" className="flex items-center gap-2.5 rounded-pill">
          <Image src="/icon.svg" alt="" width={32} height={32} className="rounded-item" loading="eager" />
          <span className="text-sm font-semibold text-ink">BoothOps</span>
        </Link>
        <span className="ml-auto text-xs text-ink-muted">{s.ready ? s.covers : <Skeleton className="h-3 w-24" />}</span>
      </header>

      <main className="flex-1 px-4 pb-28">{s.ready ? children : null}</main>

      <nav aria-label="Field app" className="fixed inset-x-0 bottom-0 z-40 mx-auto flex max-w-md justify-around border-t border-border bg-surface/90 px-2 pt-2 pb-[max(0.5rem,env(safe-area-inset-bottom))] backdrop-blur-xl md:rounded-b-shell">
        {s.tabs.map((t) => (
          <Link
            key={t.href}
            href={t.href}
            aria-current={t.active ? "page" : undefined}
            className={cn(
              "relative flex min-w-16 flex-col items-center gap-0.5 rounded-item px-3 py-1.5 text-xs transition-colors focus-visible:outline-2 focus-visible:outline-dark",
              t.active ? "text-ink" : "text-ink-muted hover:text-ink"
            )}
          >
            <span className={cn("flex h-8 w-12 items-center justify-center rounded-pill transition-colors", t.active && "bg-dark text-dark-foreground")}>
              <t.icon size={20} strokeWidth={1.75} />
            </span>
            {t.label}
            {t.count > 0 && (
              <span className="absolute top-0.5 right-2 min-w-5 rounded-pill bg-data-red px-1.5 text-center text-[0.65rem] leading-5 font-semibold text-dark-foreground tabular-nums">
                {t.count > 99 ? "99+" : t.count}
              </span>
            )}
          </Link>
        ))}
      </nav>
    </div>
  );
}
