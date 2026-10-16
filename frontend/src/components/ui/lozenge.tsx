import { cva, type VariantProps } from "class-variance-authority";
import { cn } from "@/lib/utils";

// Jira status lozenge (DESIGN.md §6): uppercase, bold, 3px radius. Status is never colour-only: always has text.
const lozenge = cva("inline-flex shrink-0 items-center rounded-sm px-1 py-0.5 text-[11px] leading-4 font-bold whitespace-nowrap uppercase tracking-wide", {
  variants: {
    tone: { success: "", warning: "", danger: "", info: "", discovery: "", neutral: "" },
    appearance: { subtle: "", bold: "text-text-inverse" },
  },
  compoundVariants: [
    { tone: "success", appearance: "subtle", class: "bg-success-subtle text-success-subtle-text" },
    { tone: "warning", appearance: "subtle", class: "bg-warning-subtle text-warning-subtle-text" },
    { tone: "danger", appearance: "subtle", class: "bg-danger-subtle text-danger-subtle-text" },
    { tone: "info", appearance: "subtle", class: "bg-info-subtle text-info-subtle-text" },
    { tone: "discovery", appearance: "subtle", class: "bg-discovery-subtle text-discovery-subtle-text" },
    { tone: "neutral", appearance: "subtle", class: "bg-neutral-subtle text-neutral-subtle-text" },
    { tone: "success", appearance: "bold", class: "bg-success" },
    { tone: "danger", appearance: "bold", class: "bg-danger" },
    { tone: "info", appearance: "bold", class: "bg-info" },
    { tone: "discovery", appearance: "bold", class: "bg-discovery" },
    { tone: "warning", appearance: "bold", class: "bg-warning text-text!" },
    { tone: "neutral", appearance: "bold", class: "bg-text-subtle" },
  ],
  defaultVariants: { tone: "neutral", appearance: "subtle" },
});

export type LozengeTone = NonNullable<VariantProps<typeof lozenge>["tone"]>;

type Props = React.HTMLAttributes<HTMLSpanElement> & VariantProps<typeof lozenge>;

export function Lozenge({ tone, appearance, className, ...props }: Props) {
  return <span className={cn(lozenge({ tone, appearance }), className)} {...props} />;
}
