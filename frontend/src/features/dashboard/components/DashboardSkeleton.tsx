import { GADGET_CARD, GADGET_GRID } from "@/components/shared/Gadget";
import { SkeletonLine } from "@/components/skeleton/SkeletonLine";
import { SkeletonPill } from "@/components/skeleton/SkeletonPill";
import { SkeletonRegion } from "@/components/skeleton/SkeletonRegion";
import { cn } from "@/lib/utils";

export function DashboardSkeleton({ summaryEnabled = false }: { summaryEnabled?: boolean }) {
  return <SkeletonRegion label="Loading dashboard">
    <div className={GADGET_GRID}>
      <section className={cn(GADGET_CARD, summaryEnabled ? "xl:col-span-4" : "xl:col-span-12")}>
        <div className="px-4 py-3"><SkeletonLine className="h-4 w-24" /></div>
        <div className="grid grid-cols-2 gap-px bg-border md:grid-cols-4 xl:grid-cols-2">
          {Array.from({ length: 4 }, (_, i) => <div key={i} className="space-y-2 bg-surface px-4 py-3"><SkeletonLine className="h-3 w-20" /><SkeletonLine className="h-6 w-10" /></div>)}
        </div>
      </section>
      {summaryEnabled && <section className={cn(GADGET_CARD, "xl:col-span-8")}>
        <div className="px-4 py-3"><SkeletonLine className="h-4 w-28" /></div>
        <div className="space-y-3 border-t border-border px-4 py-4">{Array.from({ length: 3 }, (_, i) => <SkeletonLine key={i} className="h-10 w-full" />)}</div>
      </section>}
      <section className={cn(GADGET_CARD, "col-span-12")}>
        <div className="px-4 py-3"><SkeletonLine className="h-4 w-28" /></div>
        <div className="flex flex-wrap gap-2 px-4 pb-4">{Array.from({ length: 24 }, (_, i) => <SkeletonPill key={i} className="size-10 rounded-lg" />)}</div>
      </section>
      <section className={cn(GADGET_CARD, "col-span-12")}>
        <div className="px-4 py-3"><SkeletonLine className="h-4 w-36" /></div>
        <div className="flex flex-wrap justify-end gap-2 border-b border-border px-4 py-3"><div className="flex gap-2 rounded-full bg-neutral-subtle p-1">{Array.from({ length: 4 }, (_, i) => <SkeletonLine key={i} className="h-8 w-20 rounded-full" />)}</div></div>
        <div className="h-11 px-4 pt-3"><SkeletonLine className="ml-auto h-4 w-24" /></div>
        <div className="flex gap-4 overflow-hidden p-4 md:grid md:grid-cols-3">{Array.from({ length: 3 }, (_, i) => <div key={i} className="h-[568px] w-5/6 shrink-0 rounded-xl border border-border bg-page p-3 sm:w-1/2 md:w-auto"><SkeletonLine className="mb-4 h-4 w-24" />{Array.from({ length: 3 }, (_, j) => <div key={j} className="mb-3 h-32 rounded-xl border border-border bg-surface p-3"><SkeletonLine className="mb-3 h-4 w-3/4" /><SkeletonLine className="h-3 w-1/2" /></div>)}</div>)}</div>
      </section>
    </div>
  </SkeletonRegion>;
}
