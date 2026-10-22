import { Suspense } from "react";
import { FieldShell } from "@/features/field/components/FieldShell";
import { RouteModalNavigation } from "@/components/shared/RouteModalNavigation";

// Suspense: the shell reads the pathname (Cache Components)
export default function FieldLayout({ children, modal }: LayoutProps<"/user">) {
  return (
    <Suspense>
      <RouteModalNavigation>
        <FieldShell>{children}</FieldShell>
        {modal}
      </RouteModalNavigation>
    </Suspense>
  );
}
