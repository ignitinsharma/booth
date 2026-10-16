"use client";
import Form from "next/form";
import { Search } from "lucide-react";
import { Input } from "@/components/ui/input";
import { cn } from "@/lib/utils";

// Grows from 16rem into the free space while focused or holding text, shrinks back when empty.
// flex-grow (not width) is animated so the whole 500ms is visible movement. Needs a flex-row parent.
const EXPAND = {
  sm: "sm:w-auto sm:grow-0 sm:basis-64 sm:focus-within:grow sm:has-[input:not(:placeholder-shown)]:grow",
  md: "md:w-auto md:grow-0 md:basis-64 md:focus-within:grow md:has-[input:not(:placeholder-shown)]:grow",
  lg: "lg:w-auto lg:grow-0 lg:basis-64 lg:focus-within:grow lg:has-[input:not(:placeholder-shown)]:grow",
};

type Props = {
  placeholder: string;
  /** Navigate mode: Enter goes to `action?q=…` (client-side). */
  action?: string;
  defaultValue?: string;
  /** Live mode: controlled, filters as you type. */
  value?: string;
  onChange?: (value: string) => void;
  name?: string;
  autoFocus?: boolean;
  /** Screen size from which the box expands; below it the box is full width. */
  expandFrom?: keyof typeof EXPAND;
  className?: string;
};

/** The one search box used everywhere: leading icon, smooth expand. */
export function SearchInput({
  placeholder, action, defaultValue, value, onChange, name = "q", autoFocus, expandFrom = "sm", className,
}: Props) {
  const classes = cn(
    "relative w-full transition-[flex-grow] duration-500 ease-in-out motion-reduce:transition-none",
    EXPAND[expandFrom],
    className
  );
  const field = (
    <>
      <Search size={16} strokeWidth={1.75} className="pointer-events-none absolute top-1/2 left-2.5 -translate-y-1/2 text-text-subtlest" />
      <Input
        name={name}
        type="search"
        {...(onChange ? { value, onChange: (e) => onChange(e.target.value) } : { defaultValue })}
        autoFocus={autoFocus}
        placeholder={placeholder}
        aria-label={placeholder}
        className="pl-8"
      />
    </>
  );

  return action ? (
    <Form action={action} role="search" className={classes}>
      {field}
    </Form>
  ) : (
    <form role="search" className={classes} onSubmit={(e) => e.preventDefault()}>
      {field}
    </form>
  );
}
