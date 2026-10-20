import { Suspense } from "react";
import { FieldShell } from "@/features/field/components/FieldShell";

// Suspense: the shell reads the pathname (Cache Components)
// `modal` is the @modal slot: report, daily update and password open over the current page.
export default function FieldLayout({ children, modal }: LayoutProps<"/user">) {
  return (
    <Suspense>
      <FieldShell>{children}</FieldShell>
      {modal}
    </Suspense>
  );
}
