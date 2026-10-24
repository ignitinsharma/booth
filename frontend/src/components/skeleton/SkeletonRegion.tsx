import { cn } from "@/lib/utils";

type Props = {
  label: string;
  className?: string;
  children: React.ReactNode;
};

export function SkeletonRegion({ label, className, children }: Props) {
  return (
    <div role="status" aria-busy="true" aria-label={label} className={cn(className)}>
      <span className="sr-only">{label}</span>
      {children}
    </div>
  );
}
