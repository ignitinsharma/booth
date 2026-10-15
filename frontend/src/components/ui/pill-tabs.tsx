"use client";
import { motion } from "motion/react";
import { useId } from "react";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { cn } from "@/lib/utils";

type Item<T extends string> = { value: T; label: string; count?: number };

type Props<T extends string> = {
  items: Item<T>[];
  value: T;
  onChange: (value: T) => void;
  label: string;
  className?: string;
  /** Wrap onto more lines instead of scrolling sideways (for longer lists every option must stay visible). */
  wrap?: boolean;
};

/** Pill segmented control with a sliding dark highlight (DESIGN.md §6). Scrolls sideways on small screens. */
export function PillTabs<T extends string>({ items, value, onChange, label, className, wrap }: Props<T>) {
  const id = useId();
  return (
    <Tabs value={value} onValueChange={(v) => onChange(v as T)} className={cn("min-w-0", className)}>
      <TabsList variant="line" aria-label={label} className={cn("h-auto! max-w-full justify-start gap-2 p-0", wrap ? "flex-wrap" : "overflow-x-auto")}>
        {items.map((item) => (
          <TabsTrigger
            key={item.value}
            value={item.value}
            className="h-9 flex-none rounded-pill border-border px-4 text-xs text-ink after:hidden hover:bg-surface hover:text-ink focus-visible:border-ink-subtle focus-visible:ring-2 focus-visible:ring-ring/10 focus-visible:outline-0 data-active:border-transparent data-active:text-dark-foreground"
          >
            {item.value === value && (
              <motion.span
                layoutId={`pill-${id}`}
                className="absolute inset-0 rounded-pill bg-dark"
                transition={{ type: "spring", stiffness: 500, damping: 36 }}
              />
            )}
            <span className="relative z-10 flex items-center gap-1.5">
              {item.label}
              {item.count !== undefined && <span className="tabular-nums opacity-60">{item.count}</span>}
            </span>
          </TabsTrigger>
        ))}
      </TabsList>
    </Tabs>
  );
}
