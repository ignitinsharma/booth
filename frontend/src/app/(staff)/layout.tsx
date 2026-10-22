import { Suspense } from "react";
import { StaffShell } from "@/features/shell/components/StaffShell";
import { RouteModalNavigation } from "@/components/shared/RouteModalNavigation";

// Suspense: the shell reads the pathname, which suspends on routes with dynamic params (Cache Components).
export default function StaffLayout({ children, modal }: LayoutProps<"/">) {
  return (
    <Suspense>
      <RouteModalNavigation>
        <StaffShell>{children}</StaffShell>
        {modal}
      </RouteModalNavigation>
    </Suspense>
  );
}
