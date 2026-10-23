import { Construction } from "lucide-react";
import { EmptyState } from "@/components/shared/EmptyState";
import { ButtonLink } from "@/components/ui/button-link";

export default function NotFound() {
  return (
    <div className="bg-page bg-grid-pattern flex min-h-dvh items-center justify-center p-4">
      <EmptyState
        className="w-full max-w-md"
        icon={Construction}
        title="This page isn't in the new app yet"
        description="We're rebuilding BoothOps one page at a time."
        action={<ButtonLink href="/dashboard">Back to dashboard</ButtonLink>}
      />
    </div>
  );
}
