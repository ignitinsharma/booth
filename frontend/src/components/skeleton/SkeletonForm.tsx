import { cn } from "@/lib/utils";

type Props = {
  className?: string;
  children: React.ReactNode;
};

export function SkeletonForm({ className, children }: Props) {
  return (
    <div className={cn("flex min-w-0 flex-col gap-5", className)} aria-hidden="true">
      {children}
    </div>
  );
}
