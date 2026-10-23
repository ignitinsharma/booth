import { Suspense } from "react";
import { FieldShell } from "@/features/field/components/FieldShell";

// Suspense: the shell reads the pathname (Cache Components)
export default function FieldLayout({ children }: LayoutProps<"/user">) {
  return (
    <Suspense>
      <FieldShell>{children}</FieldShell>
    </Suspense>
  );
}
