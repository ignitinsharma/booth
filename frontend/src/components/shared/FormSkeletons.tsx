import { Card } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";

/** A form section keeps the same bordered surface and spacing as its loaded fields. */
export function FormSectionSkeleton({ children }: { children: React.ReactNode }) {
  return <Card aria-hidden="true" className="gap-3 px-5">{children}</Card>;
}

/** Label and control placeholders shared by route forms and modal fallbacks. */
export function FormFieldSkeleton({ shape = "input" }: { shape?: "input" | "textarea" | "choices" }) {
  return (
    <div aria-hidden="true" className="flex flex-col gap-3">
      <Skeleton className="h-4 w-32" />
      {shape === "textarea" ? <Skeleton className="h-24 w-full rounded-lg" />
        : shape === "choices" ? <div className="flex flex-wrap gap-2"><Skeleton className="h-10 w-24 rounded-lg" /><Skeleton className="h-10 w-28 rounded-lg" /><Skeleton className="h-10 w-20 rounded-lg" /></div>
          : <Skeleton className="h-10 w-full rounded-lg" />}
    </div>
  );
}

/** Common loading geometry for a person's avatar and nearby identity text. */
export function IdentitySkeleton({ details = false }: { details?: boolean }) {
  return (
    <div aria-hidden="true" className="flex items-center gap-2">
      <Skeleton className="size-8 shrink-0 rounded-full" />
      {details && <div className="hidden flex-col gap-1.5 xl:flex"><Skeleton className="h-4 w-24" /><Skeleton className="h-3 w-14" /></div>}
    </div>
  );
}
