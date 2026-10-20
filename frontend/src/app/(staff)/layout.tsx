import { Suspense } from "react";
import { StaffShell } from "@/features/shell/components/StaffShell";

// Suspense: the shell reads the pathname, which suspends on routes with dynamic params (Cache Components).
// `modal` is the @modal slot: create-task (and later other forms) open over the current page.
export default function StaffLayout({ children, modal }: LayoutProps<"/">) {
  return (
    <Suspense>
      <StaffShell>{children}</StaffShell>
      {modal}
    </Suspense>
  );
}
