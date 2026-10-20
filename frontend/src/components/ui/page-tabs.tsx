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
};

/** Jira-style underline tabs for page sections and list filters (DESIGN.md §6): a 2px blue line slides to the active tab. */
export function PageTabs<T extends string>({ items, value, onChange, label, className }: Props<T>) {
  const id = useId();
  return (
    <Tabs value={value} onValueChange={(v) => onChange(v as T)} className={cn("min-w-0", className)}>
      <TabsList variant="line" aria-label={label} className="no-scrollbar h-auto! w-full max-w-full justify-start gap-1 overflow-x-auto rounded-none border-b border-border p-0 pb-px">
        {items.map((item) => (
          <TabsTrigger
            key={item.value}
            value={item.value}
            className="relative h-9 flex-none rounded-none border-0 px-3 text-sm font-medium text-text-subtle after:hidden hover:bg-surface-hover hover:text-text focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-focus data-active:bg-transparent! data-active:text-primary! data-active:shadow-none!"
          >
            <span className="flex items-center gap-1.5">
              {item.label}
              {item.count !== undefined && (
                <span className="rounded-full bg-neutral-subtle px-1.5 text-xs leading-5 font-semibold tabular-nums text-text-subtle">{item.count}</span>
              )}
            </span>
            {item.value === value && (
              <motion.span layoutId={`tab-${id}`} className="absolute inset-x-0 -bottom-px h-0.5 bg-primary" transition={{ duration: 0.15, ease: "easeOut" }} />
            )}
          </TabsTrigger>
        ))}
      </TabsList>
    </Tabs>
  );
}
