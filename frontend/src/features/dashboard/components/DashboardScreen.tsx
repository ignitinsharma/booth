import { LayoutGrid } from "lucide-react";
import { PageHeader } from "@/components/layout/PageHeader";
import { EmptyState } from "@/components/shared/EmptyState";

// Placeholder until Phase 4 (TODO.md, page 3)
export function DashboardScreen() {
  return (
    <>
      <PageHeader eyebrow="Today at a glance" title="Dashboard" />
      <EmptyState icon={LayoutGrid} title="The new dashboard is on its way" message="Tiles, the attention list and live activity arrive in Phase 4." />
    </>
  );
}
