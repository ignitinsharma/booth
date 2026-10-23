import { cn } from "@/lib/utils";

type Props = { children: React.ReactNode; className?: string };

/** Shared page content flow. AppShell owns the responsive page padding and area width. */
export function PageContainer({ children, className }: Props) {
  return <div className={cn("flex w-full flex-col gap-4", className)}>{children}</div>;
}
