import { Sparkles, type LucideIcon } from "lucide-react";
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
      <span className="relative mb-1 flex size-16 items-center justify-center" aria-hidden>
        <span className="absolute inset-0 rounded-full bg-primary-subtle" />
        <span className="absolute -right-0.5 -bottom-0.5 flex size-5 items-center justify-center rounded-full border border-border bg-surface text-primary-subtle-text">
          <Sparkles size={10} strokeWidth={1.75} />
        </span>
        <Icon size={24} strokeWidth={1.75} className="relative -rotate-6 text-primary-subtle-text" />
      </span>
      <div className="space-y-1">
        <h2 className="text-lg font-medium text-text">{title}</h2>
        {message && <p className="text-sm text-text-subtle">{message}</p>}
      </div>
      {action}
    </Card>
  );
}
