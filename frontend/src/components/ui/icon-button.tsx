import Link from "next/link";
import type { LucideIcon } from "lucide-react";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

const sizes = { sm: "size-8", md: "size-10", lg: "size-11" } as const;
// "dark" is shadcn's `default` variant, because --primary maps to --color-dark
const variants = { outline: "outline", dark: "default", ghost: "ghost" } as const;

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

export function IconButton({ icon: Icon, label, variant = "outline", size = "md", href, dot, className, ...props }: Props) {
  return (
    <Button
      aria-label={label}
      variant={variants[variant]}
      size="icon"
      nativeButton={!href}
      render={href ? <Link href={href} /> : undefined}
      className={cn("relative rounded-pill transition-transform hover:scale-105 active:scale-95", sizes[size], className)}
      {...props}
    >
      <Icon size={20} strokeWidth={1.75} />
      {dot && <span className="absolute top-1.5 right-1.5 size-2 rounded-pill bg-data-red ring-2 ring-surface" />}
    </Button>
  );
}
