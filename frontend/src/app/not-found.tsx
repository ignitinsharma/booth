import Link from "next/link";
import { Construction } from "lucide-react";
import { EmptyState } from "@/components/shared/EmptyState";
import { Button } from "@/components/ui/button";

export default function NotFound() {
  return (
    <div className="bg-page bg-grid-pattern flex min-h-dvh items-center justify-center p-4">
      <EmptyState
        className="w-full max-w-md"
        icon={Construction}
        title="This page isn't in the new app yet"
        message="We're rebuilding BoothOps one page at a time."
        action={<Button nativeButton={false} render={<Link href="/dashboard" />}>Back to dashboard</Button>}
      />
    </div>
  );
}
