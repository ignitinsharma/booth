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
  variant?: "line" | "segmented";
};

/** Jira-style underline tabs for page sections and list filters (DESIGN.md §6): a 2px blue line slides to the active tab. */
export function PageTabs<T extends string>({ items, value, onChange, label, className, variant = "line" }: Props<T>) {
  const id = useId();
  return (
    <Tabs value={value} onValueChange={(v) => onChange(v as T)} className={cn("min-w-0", className)}>
      <TabsList variant={variant === "line" ? "line" : "default"} aria-label={label} className={cn("no-scrollbar h-auto! max-w-full justify-start gap-1 overflow-x-auto", variant === "line" ? "w-full rounded-none border-b border-border p-0 pb-px" : "board-segmented-tabs w-fit rounded-lg! bg-surface-sunken p-1") }>
        {items.map((item) => (
          <TabsTrigger
            key={item.value}
            value={item.value}
            className={cn("relative flex-none border px-3 font-medium text-text-subtle after:hidden hover:text-text focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-focus", variant === "line" ? "h-9 rounded-none border-transparent text-sm hover:bg-surface-hover data-active:bg-transparent! data-active:text-primary! data-active:shadow-none!" : "h-8 rounded-lg! border-transparent px-2 text-[length:var(--text-board-tab)] hover:bg-surface-hover sm:px-3 data-active:border-transparent! data-active:bg-surface! data-active:text-text! data-active:shadow-none! focus-visible:outline-1! focus-visible:ring-0!")}
          >
            <span className="flex items-center gap-1.5">
              {item.label}
              {item.count !== undefined && (
                <span className="rounded-full bg-neutral-subtle px-1.5 text-xs leading-5 font-semibold tabular-nums text-text-subtle">{item.count}</span>
              )}
            </span>
            {variant === "line" && item.value === value && (
              <motion.span layoutId={`tab-${id}`} className="absolute inset-x-0 -bottom-px h-0.5 bg-primary" transition={{ duration: 0.15, ease: "easeOut" }} />
            )}
          </TabsTrigger>
        ))}
      </TabsList>
    </Tabs>
  );
}
