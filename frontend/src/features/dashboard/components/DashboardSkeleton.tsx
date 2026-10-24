import { Gadget } from "@/components/shared/Gadget";
import { Skeleton } from "@/components/ui/skeleton";
import { SkeletonCircle } from "@/components/skeleton/SkeletonCircle";
import { SkeletonLine } from "@/components/skeleton/SkeletonLine";
import { SkeletonPill } from "@/components/skeleton/SkeletonPill";
import { SkeletonRegion } from "@/components/skeleton/SkeletonRegion";

const ROW = "flex min-h-10 items-center gap-3 px-4 py-2";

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

export function DashboardSkeleton() {
  return (
    <SkeletonRegion label="Loading dashboard">
      <div className="grid grid-cols-12 items-start gap-4">
        <Gadget title="Overview" padding="none" className="xl:col-span-12">
          <div className="grid grid-cols-2 divide-border md:grid-cols-4 md:divide-x">
            {Array.from({ length: 4 }, (_, i) => (
              <div key={i} className="flex flex-col gap-2 px-4 py-3">
                <SkeletonLine className="h-3 w-20" />
                <SkeletonLine className="h-6 w-10" />
              </div>
            ))}
          </div>
        </Gadget>

        <Gadget title="Booth health" footer={{ href: "/booths", label: "See all booths" }} className="md:col-span-6 xl:col-span-4">
          <div className="flex flex-col gap-4">
            <div className="flex justify-center">
              <Skeleton className="size-38 rounded-full" />
            </div>
            <div className="flex flex-col gap-2">
              {Array.from({ length: 4 }, (_, i) => <LegendRow key={i} />)}
            </div>
          </div>
        </Gadget>

        <Gadget title="Needs your attention" padding="none" footer={{ href: "/booths?filter=Critical", label: "See critical booths" }} className="md:col-span-6 xl:col-span-8">
          <ul className="divide-y divide-border border-t border-border">
            {Array.from({ length: 3 }, (_, i) => (
              <li key={i} className={ROW}>
                <SkeletonLine className="h-3 w-10 shrink-0" />
                <div className="flex min-w-0 flex-1 flex-col gap-2">
                  <SkeletonLine className="h-3.5 w-2/3" />
                  <SkeletonLine className="h-3 w-1/2" />
                </div>
                <SkeletonPill />
                <SkeletonLine className="h-4 w-6 shrink-0" />
              </li>
            ))}
          </ul>
        </Gadget>

        <Gadget title="Open issues" padding="none" footer={{ href: "/issues", label: "See all issues" }} className="md:col-span-6 xl:col-span-4">
          <ul className="divide-y divide-border border-t border-border">
            {Array.from({ length: 3 }, (_, i) => <li key={i}><IssueRow /></li>)}
          </ul>
        </Gadget>

        <Gadget title="Overdue tasks" padding="none" footer={{ href: "/tasks?status=overdue", label: "See all overdue tasks" }} className="md:col-span-6 xl:col-span-4">
          <ul className="divide-y divide-border border-t border-border">
            {Array.from({ length: 3 }, (_, i) => <li key={i}><TaskRowSkeleton /></li>)}
          </ul>
        </Gadget>

        <Gadget title="Activity stream" className="md:col-span-6 xl:col-span-4">
          <div className="flex flex-col gap-4">
            {Array.from({ length: 4 }, (_, i) => (
              <div key={i} className="flex items-start gap-3">
                <SkeletonCircle className="size-8" />
                <div className="flex flex-1 flex-col gap-2">
                  <SkeletonLine className="h-3.5 w-3/4" />
                  <SkeletonLine className="h-3 w-1/2" />
                </div>
              </div>
            ))}
          </div>
        </Gadget>
      </div>
    </SkeletonRegion>
  );
}
