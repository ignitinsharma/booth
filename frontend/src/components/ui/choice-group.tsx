"use client";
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

/** Pick-one choice inside a form (priority, audience, yes/no…): compact Jira-style button group. */
export function ChoiceGroup<T extends string>({ items, value, onChange, label, className, wrap }: Props<T>) {
  return (
    <Tabs value={value} onValueChange={(v) => onChange(v as T)} className={cn("min-w-0", className)}>
      <TabsList aria-label={label} className={cn("h-auto! max-w-full justify-start gap-1.5 rounded-none bg-transparent p-0", wrap ? "flex-wrap" : "overflow-x-auto")}>
        {items.map((item) => (
          <TabsTrigger
            key={item.value}
            value={item.value}
            className="h-8 flex-none rounded-md border border-border bg-surface px-3 text-sm font-medium text-text-subtle after:hidden hover:bg-surface-hover hover:text-text focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-focus data-active:border-primary! data-active:bg-primary-subtle! data-active:text-primary-subtle-text! data-active:shadow-none!"
          >
            {item.label}
            {item.count !== undefined && <span className="tabular-nums opacity-70">{item.count}</span>}
          </TabsTrigger>
        ))}
      </TabsList>
    </Tabs>
  );
}
