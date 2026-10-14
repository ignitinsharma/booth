import Form from "next/form";
import { Search } from "lucide-react";
import { Input } from "@/components/ui/input";
import { cn } from "@/lib/utils";

type Props = {
  action: string;
  placeholder: string;
  name?: string;
  defaultValue?: string;
  autoFocus?: boolean;
  /** Grows to fill the free space while focused or holding text; shrinks back when empty (sm and up). */
  expandable?: boolean;
  className?: string;
};

/** Pill search box with a leading icon. Submits as a GET form (?q=) with client-side navigation. */
export function SearchInput({ action, placeholder, name = "q", defaultValue, autoFocus, expandable, className }: Props) {
  return (
    <Form
      action={action}
      role="search"
      className={cn(
        "relative",
        expandable &&
          "w-full transition-[width] duration-300 ease-out sm:w-72 sm:focus-within:w-full sm:has-[input:not(:placeholder-shown)]:w-full",
        className
      )}
    >
      <Search size={18} strokeWidth={1.75} className="pointer-events-none absolute top-1/2 left-4 -translate-y-1/2 text-ink-subtle" />
      <Input
        name={name}
        type="search"
        defaultValue={defaultValue}
        autoFocus={autoFocus}
        placeholder={placeholder}
        aria-label={placeholder}
        className="bg-surface/70 pl-11"
      />
    </Form>
  );
}
