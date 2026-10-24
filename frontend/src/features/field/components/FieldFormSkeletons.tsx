import { FormFieldSkeleton, FormSectionSkeleton } from "@/components/shared/FormSkeletons";
import { Skeleton } from "@/components/ui/skeleton";

export function DailyUpdateSkeleton() {
  return (
    <div role="status" aria-busy="true" aria-label="Loading daily update" className="flex flex-col gap-4">
      <Skeleton aria-hidden="true" className="h-10 w-36 rounded-lg" />
      <FormSectionSkeleton>
        <div className="flex items-center justify-between gap-3"><Skeleton className="h-4 w-24" /><Skeleton className="h-3 w-32" /></div>
        <FormFieldSkeleton shape="choices" />
      </FormSectionSkeleton>
      <FormSectionSkeleton><FormFieldSkeleton shape="textarea" /></FormSectionSkeleton>
      <FormSectionSkeleton><FormFieldSkeleton shape="choices" /></FormSectionSkeleton>
      <Skeleton aria-hidden="true" className="h-12 w-full rounded-lg" />
    </div>
  );
}

export function ReportIssueSkeleton() {
  return (
    <div role="status" aria-busy="true" aria-label="Loading issue report form" className="flex flex-col gap-4">
      <FormSectionSkeleton><FormFieldSkeleton shape="choices" /><FormFieldSkeleton shape="choices" /></FormSectionSkeleton>
      <FormSectionSkeleton><FormFieldSkeleton shape="textarea" /><div aria-hidden="true" className="flex gap-2"><Skeleton className="h-10 w-24 rounded-lg" /><Skeleton className="h-10 w-28 rounded-lg" /><Skeleton className="h-10 w-24 rounded-lg" /></div></FormSectionSkeleton>
      <FormSectionSkeleton><FormFieldSkeleton shape="choices" /></FormSectionSkeleton>
      <Skeleton aria-hidden="true" className="h-12 w-full rounded-lg" />
    </div>
  );
}
