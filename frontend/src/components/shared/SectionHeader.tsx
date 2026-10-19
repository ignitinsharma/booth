import { cn } from "@/lib/utils";

type Props = {
  /** Ties the section's `aria-labelledby` to this heading. */
  id?: string;
  title: string;
  /** Small count after the title. Hidden when zero or absent. */
  count?: number;
  /** A quiet link or button on the right. */
  action?: React.ReactNode;
  className?: string;
};

/** Title + optional count + optional right action, one style for the tasks board's sections and Home. */
export function SectionHeader({ id, title, count, action, className }: Props) {
  return (
    <div className={cn("flex items-baseline justify-between gap-2", className)}>
      <h2 id={id} className="text-base font-semibold text-text">
        {title}
        {count !== undefined && count > 0 && (
          <span className="ml-2 text-sm font-normal text-text-subtlest tabular-nums">{count}</span>
        )}
      </h2>
      {action}
    </div>
  );
}
