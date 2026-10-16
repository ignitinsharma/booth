import type { LucideIcon } from "lucide-react";
import { Card } from "@/components/ui/card";
import { cn } from "@/lib/utils";

type Props = {
  icon: LucideIcon;
  title: string;
  message?: React.ReactNode;
  action?: React.ReactNode;
  className?: string;
};

/** Icon + message + optional call to action, for empty lists and placeholder pages. */
export function EmptyState({ icon: Icon, title, message, action, className }: Props) {
  return (
    <Card className={cn("items-center px-6 py-12 text-center", className)}>
      <span className="flex size-12 items-center justify-center rounded-md bg-neutral-subtle text-text-subtle">
        <Icon size={22} strokeWidth={1.75} />
      </span>
      <div className="space-y-1">
        <h2 className="text-lg font-medium text-text">{title}</h2>
        {message && <p className="text-sm text-text-subtle">{message}</p>}
      </div>
      {action}
    </Card>
  );
}
