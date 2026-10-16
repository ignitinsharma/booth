import Link from "next/link";
import type { LucideIcon } from "lucide-react";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

// Square, rounded-md icon buttons (DESIGN.md §4.1): avatars and dots are the only circles.
const sizes = { sm: "size-7", md: "size-8", lg: "size-10" } as const;
const variants = {
  /** Jira "default": white with a 1px border */
  outline: "border-border bg-surface text-text-subtle hover:bg-surface-hover hover:text-text",
  /** selected / primary */
  dark: "bg-primary text-text-inverse hover:bg-primary-hover",
  /** Jira "subtle": no border */
  ghost: "text-text-subtle hover:bg-surface-hover hover:text-text",
} as const;

type Props = Omit<React.ComponentProps<typeof Button>, "children" | "size" | "variant"> & {
  icon: LucideIcon;
  label: string;
  variant?: keyof typeof variants;
  size?: keyof typeof sizes;
  /** Renders a Next.js link instead of a button. */
  href?: string;
  /** Shows a small red notification dot. */
  dot?: boolean;
};

export function IconButton({ icon: Icon, label, variant = "ghost", size = "md", href, dot, className, ...props }: Props) {
  return (
    <Button
      aria-label={label}
      title={label}
      variant="ghost"
      size="icon"
      nativeButton={!href}
      render={href ? <Link href={href} /> : undefined}
      className={cn("relative", variants[variant], sizes[size], className)}
      {...props}
    >
      <Icon size={size === "lg" ? 20 : 18} strokeWidth={1.75} />
      {dot && <span className="absolute top-1 right-1 size-2 rounded-full bg-danger ring-2 ring-surface" />}
    </Button>
  );
}
