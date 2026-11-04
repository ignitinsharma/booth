import { GADGET_CARD, GADGET_GRID, gadgetBodyClass } from "@/components/shared/Gadget";
import { SkeletonCardFooter } from "@/components/skeleton/SkeletonCardFooter";
import { SkeletonCardHeader } from "@/components/skeleton/SkeletonCardHeader";
import { SkeletonCircle } from "@/components/skeleton/SkeletonCircle";
import { SkeletonLine } from "@/components/skeleton/SkeletonLine";
import { SkeletonList } from "@/components/skeleton/SkeletonList";
import { SkeletonPill } from "@/components/skeleton/SkeletonPill";
import { SkeletonRegion } from "@/components/skeleton/SkeletonRegion";
import { cn } from "@/lib/utils";

const ROW = "flex min-h-10 items-center gap-3 px-4 py-2";

type WidgetProps = {
  className?: string;
  padding?: "md" | "none";
  titleWidth: string;
  footerWidth?: string;
  children: React.ReactNode;
};

function DashboardWidget({ className, padding = "none", titleWidth, footerWidth, children }: WidgetProps) {
  return (
    <section className={cn(GADGET_CARD, className)} aria-hidden="true">
      <SkeletonCardHeader width={titleWidth} />
      <div className={gadgetBodyClass(padding)}>{children}</div>
      {footerWidth && <SkeletonCardFooter width={footerWidth} />}
    </section>
  );
}

function LegendRow() {
  return (
    <div className="flex items-center gap-2">
      <SkeletonCircle className="size-2.5" />
      <SkeletonLine className="h-3 w-24" />
      <SkeletonLine className="ml-auto h-3 w-8" />
    </div>
  );
}

function IssueRow() {
  return (
    <div className={ROW}>
      <SkeletonPill className="w-16" />
      <SkeletonLine className="ml-auto h-4 w-8" />
    </div>
  );
}

function TaskRowSkeleton() {
  return (
    <div className={ROW}>
      <div className="flex min-w-0 flex-1 flex-col gap-2">
        <SkeletonLine className="h-3.5 w-3/4" />
        <SkeletonLine className="h-3 w-1/2" />
      </div>
      <SkeletonPill className="w-12" />
    </div>
  );
}

export function DashboardSkeleton({ summaryEnabled = false }: { summaryEnabled?: boolean }) {
  return (
    <SkeletonRegion label="Loading dashboard">
      <div className={GADGET_GRID}>
        <DashboardWidget titleWidth="w-28" className={summaryEnabled ? "md:col-span-12 xl:col-span-4" : "xl:col-span-12"}>
          <div className="grid h-full grid-cols-2 gap-px bg-border md:grid-cols-4 xl:grid-cols-2">
            {Array.from({ length: 4 }, (_, i) => (
              <div key={i} className="flex h-full flex-col justify-center gap-2 bg-surface px-4 py-3">
                <SkeletonLine className="h-3 w-20" />
                <SkeletonLine className="h-6 w-10" />
              </div>
            ))}
          </div>
        </DashboardWidget>

        {summaryEnabled && (
          <DashboardWidget titleWidth="w-32" className="md:col-span-12 xl:col-span-8">
            <div className="max-h-96 overflow-hidden px-4">
              <SkeletonList count={4} compact />
            </div>
          </DashboardWidget>
        )}

        <DashboardWidget titleWidth="w-28" className="col-span-12">
          <div className="flex flex-col gap-4">
            <div className="flex flex-wrap gap-2">
              {Array.from({ length: 24 }, (_, i) => <SkeletonPill key={i} className="size-10 rounded-lg" />)}
            </div>
            <div className="flex flex-wrap gap-4">
              {Array.from({ length: 3 }, (_, i) => <SkeletonLine key={i} className="h-3 w-24" />)}
            </div>
          </div>
        </DashboardWidget>

        <DashboardWidget titleWidth="w-32" footerWidth="w-24" className="md:col-span-6 xl:col-span-6">
          <div className="flex flex-col gap-4">
            <SkeletonLine className="h-5 w-48" />
            <SkeletonLine className="h-3 w-full rounded-full" />
            <div className="flex flex-col gap-2">
              {Array.from({ length: 3 }, (_, i) => <LegendRow key={i} />)}
            </div>
            <SkeletonLine className="h-3 w-3/4" />
          </div>
        </DashboardWidget>

        <DashboardWidget titleWidth="w-36" className="md:col-span-6 xl:col-span-6">
          <ul className="divide-y divide-border border-t border-border">
            {Array.from({ length: 3 }, (_, i) => (
              <li key={i} className={ROW}>
                <SkeletonCircle className="size-4 shrink-0" />
                <div className="flex min-w-0 flex-1 flex-col gap-2">
                  <SkeletonLine className="h-3.5 w-2/3" />
                  <SkeletonLine className="h-3 w-1/2" />
                </div>
                <SkeletonLine className="h-4 w-4 shrink-0" />
              </li>
            ))}
          </ul>
        </DashboardWidget>

        <DashboardWidget titleWidth="w-28" footerWidth="w-28" className="md:col-span-6 xl:col-span-4">
          <ul className="divide-y divide-border border-t border-border">
            {Array.from({ length: 3 }, (_, i) => <li key={i}><IssueRow /></li>)}
          </ul>
        </DashboardWidget>

        <DashboardWidget titleWidth="w-32" footerWidth="w-32" className="md:col-span-6 xl:col-span-4">
          <ul className="divide-y divide-border border-t border-border">
            {Array.from({ length: 3 }, (_, i) => <li key={i}><TaskRowSkeleton /></li>)}
          </ul>
        </DashboardWidget>

        <DashboardWidget titleWidth="w-36" footerWidth="w-36" className="md:col-span-6 xl:col-span-4">
          <SkeletonList count={3} compact />
        </DashboardWidget>
      </div>
    </SkeletonRegion>
  );
}
