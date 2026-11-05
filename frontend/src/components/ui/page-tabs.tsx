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
      <TabsList variant={variant === "line" ? "line" : "default"} aria-label={label} className={cn("no-scrollbar h-auto! max-w-full justify-start gap-1 overflow-x-auto", variant === "line" ? "w-full rounded-none border-b border-border p-0 pb-px" : "w-fit rounded-full! bg-neutral-subtle p-1") }>
        {items.map((item) => (
          <TabsTrigger
            key={item.value}
            value={item.value}
            className={cn("relative h-9 flex-none border px-3 text-sm font-medium text-text-subtle after:hidden hover:text-text focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-focus data-active:shadow-none!", variant === "line" ? "rounded-none border-transparent hover:bg-surface-hover data-active:bg-transparent! data-active:text-primary!" : "rounded-full! border-transparent px-2 text-xs hover:bg-surface-hover sm:px-3 sm:text-sm data-active:border-border! data-active:bg-surface! data-active:text-text!")}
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
