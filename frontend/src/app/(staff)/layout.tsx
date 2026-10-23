import { Suspense } from "react";
import { StaffShell } from "@/features/shell/components/StaffShell";

// Suspense: the shell reads the pathname, which suspends on routes with dynamic params (Cache Components).
export default function StaffLayout({ children }: LayoutProps<"/">) {
  return (
    <Suspense>
      <StaffShell>{children}</StaffShell>
    </Suspense>
  );
}
