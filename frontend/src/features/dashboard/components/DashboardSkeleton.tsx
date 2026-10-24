import { Gadget } from "@/components/shared/Gadget";
import { Skeleton } from "@/components/ui/skeleton";

function DashboardRowSkeleton({ count = 3, kind = "list" }: { count?: number; kind?: "list" | "task" | "count" | "activity" }) {
  return (
    <div aria-hidden="true" className="divide-y divide-border border-t border-border">
      {Array.from({ length: count }, (_, i) => (
        <div key={i} className="flex min-h-10 items-center gap-3 px-4 py-2">
          {kind === "count" ? (
            <><Skeleton className="h-5 w-20" /><Skeleton className="ml-auto h-5 w-6" /></>
          ) : (
            <>
              {kind === "list" && <Skeleton className="h-4 w-12 shrink-0" />}
              {kind === "activity" && <Skeleton className="size-8 shrink-0 rounded-full" />}
              <span className="flex min-w-0 flex-1 flex-col gap-1.5">
                <Skeleton className="h-4 w-2/3 max-w-full" />
                <Skeleton className="h-3 w-4/5 max-w-full" />
              </span>
              {(kind === "list" || kind === "task") && <Skeleton className="h-5 w-14 shrink-0" />}
            </>
          )}
        </div>
      ))}
    </div>
  );
}

/** Mirrors the real gadget grid and keeps each surface visible while its data loads. */
export function DashboardSkeleton({ showOverdue = true }: { showOverdue?: boolean }) {
  return (
    <div role="status" aria-label="Loading dashboard" aria-busy="true" className="flex flex-col gap-6">
      <div aria-hidden="true" className="flex flex-col gap-2">
        <Skeleton className="h-4 w-24" />
        <Skeleton className="h-7 w-72 max-w-full" />
        <Skeleton className="h-4 w-56 max-w-full" />
      </div>
      <div className="grid grid-cols-12 items-start gap-4">
        <Gadget title="Overview" padding="none" className="xl:col-span-12">
          <div aria-hidden="true" className="grid grid-cols-2 divide-border md:grid-cols-4 md:divide-x">
            {Array.from({ length: 4 }, (_, i) => (
              <div key={i} className="flex flex-col gap-2 px-4 py-3">
                <Skeleton className="h-3 w-20 max-w-full" />
                <Skeleton className="h-7 w-12" />
              </div>
            ))}
          </div>
        </Gadget>
        <Gadget title="Booth health" footer={{ href: "/booths", label: "See all booths" }} loading className="md:col-span-6 xl:col-span-4">
          <div aria-hidden="true" className="flex flex-col gap-4">
            <Skeleton className="size-38 self-center rounded-full" />
            <div className="space-y-2">
              {Array.from({ length: 3 }, (_, i) => <Skeleton key={i} className="h-4 w-full" />)}
            </div>
            <Skeleton className="h-5 w-36 max-w-full" />
          </div>
        </Gadget>
        <Gadget title="Needs your attention" padding="none" footer={{ href: "/booths?filter=Critical", label: "See critical booths" }} loading className="md:col-span-6 xl:col-span-8">
          <DashboardRowSkeleton count={4} />
        </Gadget>
        <Gadget title="Open issues" padding="none" footer={{ href: "/issues", label: "See all issues" }} loading className="md:col-span-6 xl:col-span-4">
          <DashboardRowSkeleton kind="count" />
        </Gadget>
        {showOverdue && (
          <Gadget title="Overdue tasks" padding="none" footer={{ href: "/tasks?status=overdue", label: "See all overdue tasks" }} loading className="md:col-span-6 xl:col-span-4">
            <DashboardRowSkeleton kind="task" />
          </Gadget>
        )}
        <Gadget title="Activity stream" className="md:col-span-6 xl:col-span-4">
          <DashboardRowSkeleton kind="activity" count={4} />
        </Gadget>
      </div>
    </div>
  );
}

export { DashboardRowSkeleton };
