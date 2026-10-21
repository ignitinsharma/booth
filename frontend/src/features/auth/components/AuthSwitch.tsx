import Link from "next/link";
import { cn } from "@/lib/utils";

type Props = { active: "signin" | "signup" };

const ITEMS = [
  { value: "signin", label: "Sign in", href: "/admin/login" },
  { value: "signup", label: "Create workspace", href: "/admin/signup" },
] as const;

/** The prominent two-item switch between the admin sign-in and signup screens. */
export function AuthSwitch({ active }: Props) {
  return (
    <nav
      aria-label="Admin access"
      className="grid grid-cols-2 gap-1 rounded-lg border border-border bg-neutral-subtle p-1"
    >
      {ITEMS.map((item) => {
        const selected = active === item.value;
        return (
          <Link
            key={item.value}
            href={item.href}
            aria-current={selected ? "page" : undefined}
            className={cn(
              "flex h-10 items-center justify-center rounded-md border px-3 text-sm font-medium transition-colors",
              "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus",
              selected
                ? "border-border bg-surface text-text"
                : "border-transparent text-text-subtle hover:bg-surface-hover hover:text-text",
            )}
          >
            {item.label}
          </Link>
        );
      })}
    </nav>
  );
}
