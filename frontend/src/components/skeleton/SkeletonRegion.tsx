import { cn } from "@/lib/utils";

type Props = {
  label: string;
  className?: string;
  busy?: boolean;
  children: React.ReactNode;
};

export function SkeletonRegion({ label, className, busy = true, children }: Props) {
  if (!busy) return <div className={cn(className)}>{children}</div>;
  return (
    <div role="status" aria-busy="true" aria-label={label} className={cn(className)}>
      <span className="sr-only">{label}</span>
      {children}
    </div>
  );
}
