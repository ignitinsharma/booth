import Link from "next/link";
import type { ComponentProps } from "react";
import { type VariantProps } from "class-variance-authority";
import { cn } from "cn";
import { buttonVariants } from "./button";

type ButtonLinkProps = ComponentProps<typeof Link> & VariantProps<typeof buttonVariants>;

/** A navigation link with the same visual contract as Button. */
export function ButtonLink({ className, variant = "default", size = "default", ...props }: ButtonLinkProps) {
  return (
    <Link
      data-slot="button"
      className={cn(buttonVariants({ variant, size, className }))}
      {...props}
    />
  );
}
