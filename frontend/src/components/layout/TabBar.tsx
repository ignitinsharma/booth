import Link from "next/link";
import type { LucideIcon } from "lucide-react";
import { cn } from "@/lib/utils";

/** Fixed phone tab bar (staff bottom nav and the field app). */
export function TabBar({ label, children, className }: { label: string; children: React.ReactNode; className?: string }) {
  return (
    <nav
      aria-label={label}
      className={cn("fixed inset-x-0 bottom-0 z-40 flex justify-around border-t border-border bg-surface px-1 pb-[env(safe-area-inset-bottom)]", className)}
    >
      {children}
    </nav>
  );
}

type ItemProps = {
  href?: string;
  label: string;
  icon: LucideIcon;
  active: boolean;
  count?: number;
  /** A button instead of a link (e.g. "More"). */
  onClick?: React.MouseEventHandler<HTMLButtonElement>;
} & Omit<React.ComponentProps<"button">, "onClick">;

/** One tab: icon over a short label; the active tab is blue with a 2px top bar. */
export function TabBarItem({ href, label, icon: Icon, active, count = 0, onClick, ...props }: ItemProps) {
  const cls = cn(
    "relative flex min-w-16 flex-1 flex-col items-center gap-0.5 py-2 text-[11px] font-medium transition-colors focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-focus",
    active ? "text-primary" : "text-text-subtle hover:text-text"
  );
  const body = (
    <>
      {active && <span className="absolute inset-x-3 top-0 h-0.5 rounded-full bg-primary" aria-hidden />}
      <Icon size={20} strokeWidth={1.75} />
      {label}
      {count > 0 && (
        <span className="absolute top-1 left-1/2 ml-1.5 min-w-4 rounded-full bg-danger px-1 text-center text-[10px] leading-4 font-semibold tabular-nums text-text-inverse">
          {count > 99 ? "99+" : count}
        </span>
      )}
    </>
  );
  return href ? (
    <Link href={href} aria-current={active ? "page" : undefined} className={cls}>
      {body}
    </Link>
  ) : (
    <button type="button" onClick={onClick} className={cls} {...props}>
      {body}
    </button>
  );
}
