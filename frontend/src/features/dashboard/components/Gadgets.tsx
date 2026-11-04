import Link from "next/link";
import { Gadget } from "@/components/shared/Gadget";
import { cn } from "@/lib/utils";

/** Compact headline numbers; each links to its page. */
export function OverviewGadget({ items, className }: {
  items: { label: string; value: number; href?: string; alert?: boolean }[];
  className?: string;
}) {
  return (
    <Gadget title="Overview" padding="none" className={cn("md:col-span-12 xl:col-span-4", className)}>
      <dl className="grid h-full grid-cols-2 gap-px bg-border md:grid-cols-4 xl:grid-cols-2">
        {items.map((i) => {
          const body = (
            <>
              <dt className="text-xs font-medium text-text-subtle">{i.label}</dt>
              <dd className={cn("text-2xl font-semibold tabular-nums text-text", i.alert && "text-danger")}>{i.value}</dd>
            </>
          );
          const cell = "flex h-full flex-col justify-center gap-1 bg-surface px-4 py-3 transition-colors";
          return i.href ? (
            <Link key={i.label} href={i.href} className={cn(cell, "hover:bg-surface-hover focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-focus")}>
              {body}
            </Link>
          ) : (
            <div key={i.label} className={cell}>{body}</div>
          );
        })}
      </dl>
    </Gadget>
  );
}
