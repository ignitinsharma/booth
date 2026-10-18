import { Suspense } from "react";
import { FieldShell } from "@/features/field";

// Suspense: the shell reads the pathname (Cache Components)
export default function FieldLayout({ children }: { children: React.ReactNode }) {
  return (
    <Suspense>
      <FieldShell>{children}</FieldShell>
    </Suspense>
  );
}
