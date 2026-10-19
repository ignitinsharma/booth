# DESIGN.md — UI System (Jira / Atlassian-style theme)

> Source of truth for every component and page in this project.
> Stack: **Next.js (App Router) · TypeScript · Tailwind CSS**.
> Visual direction: clean, dense, work-management UI like Jira. Flat white surfaces, 1px borders, blue primary, small radii, labeled sidebar, status lozenges.
> Colors are based on the Atlassian design language (approximate hex values). Tune them once in `globals.css` and the whole app follows.

---

## 0. The Golden Rule: Reuse Before You Build

Before writing any new UI:

1. Check `src/components/ui/` for a primitive that already does it.
2. Check `src/components/shared/` for a composed pattern.
3. Check `src/features/<feature>/components/` for a feature-specific piece.
4. **Extend** (new `variant` / new prop) instead of duplicating.
5. Only if none fit, create a new component, in the lowest layer where it makes sense.

Never hard-code a color, radius, shadow or font size in a component. Use semantic tokens (section 2).

---

## 1. Libraries

Only what is installed and approved (CLAUDE.md rule 2). Anything else needs admin approval first.

| Purpose | Package | Notes |
|---|---|---|
| Components | **shadcn/ui** on **Base UI** (`@base-ui/react`, style base-nova) | Not Radix. Check the generated file in `components/ui/` for prop and `data-*` names |
| Icons | **`lucide-react`** | Only icon set. Stroke `1.75`; 16 inline/buttons, 18–20 sidebar and top bar, 24 empty states |
| Animation | **`motion`** | Popovers, tab underline, list fades (section 8) |
| Class utilities | **`cn`** package (re-exported from `lib/utils`) | Does the clsx + tailwind-merge job |
| Variants | `class-variance-authority` (cva) | Typed component variants |
| Charts | **`recharts`** | Styled to our tokens |
| Data fetching | `@tanstack/react-query` | All server state |
| Font | `next/font` → **Inter** | Closest free match to Atlassian Sans |

Tables are row lists in a `Card` (a shared column template per list, e.g. `TASK_COLUMNS`), not a table library: they stack on phones.
No `@tanstack/react-table`, no Phosphor, no clsx/tailwind-merge (decided 2026-10-16).

---

## 2. Design Tokens (semantic)

Tokens are named by **role**, not by look, so a theme is just a set of values. Put these in `src/app/globals.css`. (Tailwind v4 CSS-first. On v3, map the same names in `tailwind.config.ts > theme.extend`.)

```css
@import "tailwindcss";

@theme {
  --font-sans: var(--font-inter), ui-sans-serif, system-ui, sans-serif;

  /* Surfaces */
  --color-page: #f7f8f9;            /* app background (sunken) */
  --color-surface: #ffffff;         /* cards, topbar, sidebar */
  --color-surface-hover: #f1f2f4;   /* row / item hover */
  --color-surface-pressed: #dcdfe4;
  --color-border: #dcdfe4;          /* default 1px border */
  --color-border-strong: #b3b9c4;

  /* Text */
  --color-text: #172b4d;            /* headings, primary text */
  --color-text-subtle: #44546f;     /* secondary text, icons */
  --color-text-subtlest: #626f86;   /* meta, placeholders, axis labels */
  --color-text-disabled: #8993a4;
  --color-text-inverse: #ffffff;

  /* Primary (brand / action) */
  --color-primary: #0c66e4;
  --color-primary-hover: #0055cc;
  --color-primary-pressed: #09326c;
  --color-primary-subtle: #e9f2ff;  /* selected nav item, selected row */
  --color-primary-subtle-text: #0055cc;
  --color-focus: #388bff;           /* 2px focus ring */

  /* Status: bold (fills, bars, dots) */
  --color-success: #1f845a;
  --color-warning: #f5cd47;
  --color-danger: #c9372c;
  --color-info: #0c66e4;
  --color-discovery: #6e5dc6;       /* purple */

  /* Status: subtle (lozenge background / text) */
  --color-success-subtle: #dcfff1;
  --color-success-subtle-text: #216e4e;
  --color-warning-subtle: #fff7d6;
  --color-warning-subtle-text: #7f5f01;
  --color-danger-subtle: #ffeceb;
  --color-danger-subtle-text: #ae2e24;
  --color-info-subtle: #e9f2ff;
  --color-info-subtle-text: #0055cc;
  --color-discovery-subtle: #f3f0ff;
  --color-discovery-subtle-text: #5e4db2;
  --color-neutral-subtle: #f1f2f4;
  --color-neutral-subtle-text: #44546f;

  /* Data viz */
  --color-data-blue: #1d7afc;
  --color-data-teal: #2898bd;
  --color-data-green: #22a06b;
  --color-data-yellow: #e2b203;
  --color-data-orange: #faa53d;
  --color-data-red: #e34935;
  --color-data-purple: #8270db;
  --color-data-gray: #8590a2;
  --color-track: #ebecf0;           /* empty progress / donut track */

  /* Radius (small and crisp) */
  --radius-sm: 3px;                 /* lozenges, checkboxes */
  --radius-md: 4px;                 /* buttons, inputs, tabs */
  --radius-lg: 8px;                 /* cards, popovers, modals */
  --radius-full: 9999px;            /* avatars, dots */

  /* Shadows (floating layers, plus a hint of lift for overview cards) */
  --shadow-raised: 0 1px 1px rgb(9 30 66 / 0.25), 0 0 1px rgb(9 30 66 / 0.31);
  --shadow-overlay: 0 8px 12px rgb(9 30 66 / 0.15), 0 0 1px rgb(9 30 66 / 0.31);
  --shadow-card: 0 1px 2px rgb(9 30 66 / 0.06), 0 2px 8px rgb(9 30 66 / 0.06);   /* overview/stat cards only */
}

body { background: var(--color-page); color: var(--color-text); font-size: 14px; }
```

### Typography scale (base 14px)

| Role | Classes |
|---|---|
| Page title | `text-2xl font-semibold tracking-tight text-text` (24px) |
| Section / card title | `text-base font-semibold text-text` (16px) |
| Body | `text-sm text-text` (14px) |
| Secondary / meta | `text-xs text-text-subtle` (12px) |
| Lozenge / overline | `text-[11px] font-bold uppercase tracking-wide` |
| Numbers / KPIs | `tabular-nums` always |

### Spacing and density

8px grid. Page padding `p-6`. Card padding `p-4`. Gap between cards `gap-4`. Table row height 40px. Button height 32px (default), 24px (compact), 40px (large). Dense is the default; do not add extra whitespace.

### Elevation

Cards sit **flat** with a 1px border and no shadow. Only floating layers (dropdowns, popovers, modals, dragged board cards) use `shadow-overlay` / `shadow-raised` — plus one exception: **overview/stat cards** (dashboard KPI tiles, the field Home totals and booth cards) may add `shadow-card`, a very light lift (~6% alpha) that keeps the 1px border. It is not for lists, tables, forms or colored/alert cards.

---

## 3. Layout Anatomy

```
┌ Topbar (h-14, bg-surface, border-b) ────────────────────────────────┐
│ Logo · Your work ▾ · Projects ▾ · Dashboards ▾ · [ Create ] │ Search │ 🔔 ? ⚙ Avatar │
├ Sidebar (w-60) ┬ Main (bg-page, p-6) ───────────────────────────────┤
│ Project header │ Breadcrumbs                                        │
│ ─ Planning     │ Page title                       [Actions]         │
│   Timeline     │ Tabs (underline)                                   │
│   Board        │ ┌ Gadget ┬ Gadget ┬ Gadget ┐   (cards, shadow-card)│
│   List         │ └────────┴────────┴────────┘                        │
│ ─ Development  │                                                    │
│ [Collapse «]   │                                                    │
└────────────────┴────────────────────────────────────────────────────┘
```

- **Topbar:** white, 56px, bottom border. Left: logo, nav links with chevrons, blue **Create** button. Right: search (`w-64`, expands on focus), notifications, help, settings, avatar.
- **Sidebar:** 240px, white, right border, **labeled** items (icon 20 + text 14 `font-semibold`). Group headings are small uppercase `text-text-subtlest`. Selected item: `bg-primary-subtle text-primary-subtle-text` with a 2px blue left indicator. Collapses to a 64px icon rail.
- **Main:** `bg-page`, content max width `1440px`. Breadcrumbs → title row (actions right) → tabs → content.
- **Dashboard grid:** `grid grid-cols-12 gap-4`. Gadgets span 4, 6, 8 or 12 columns. Mobile: 1 column, sidebar becomes a drawer.
- **Field app:** the same `AppShell` frame as staff (labeled sidebar on desktop, bottom bar + drawer on phones), driven by `fieldNav` and rendered by `FieldShell` with `FieldTopbar`. Same tokens throughout; a full-width `banner` slot under the topbar carries the offline notice. Sections: Home, My booths, Tasks, Daily update, Report issue, Messages, Me (the first four of these — Home, Tasks, Messages, Me — are the phone bottom bar, the rest sit behind "More").

---

## 4. Component Catalog

Build each once, reuse with props and variants.

### 4.1 Primitives: `src/components/ui/`

| Component | Description | Variants / props |
|---|---|---|
| `Button` | 32px, 4px radius, medium weight. **Variant names are shadcn's**: `default` = primary (blue), `outline`/`secondary` = Jira default (grey), `ghost` = subtle, `destructive` = danger, `link` | `size: default (32) \| sm (28) \| xs (24) \| lg (40) \| icon*` |
| `IconButton` | Square rounded-md icon button (not circular) | `variant: default \| subtle`, `size`, `label` (required) |
| `Card` | White, 1px border, 8px radius, no shadow (add `shadow-card` on overview/stat cards only) | `padding: md \| sm \| none`, `interactive` (hover border + bg) |
| `CardHeader` | Title left, actions right, optional bottom border | `title`, `actions` |
| `Lozenge` | Status badge, uppercase bold, 3px radius | `tone: success \| warning \| danger \| info \| discovery \| neutral`, `appearance: subtle \| bold` |
| `PageTabs` | Underline tabs for page sections and list filters, 2px blue indicator slides between tabs (shadcn already owns the name `Tabs`) | `items` (with optional `count`), `value`, `onChange`, `label` |
| `ChoiceGroup` | Pick-one choice inside a form (priority, audience, yes/no): compact button group, selected = blue subtle | `items`, `value`, `onChange`, `label`, `wrap` |
| `Avatar` / `AvatarGroup` | Round, initials fallback, stacked group with `+N` | `size: xs \| sm \| md \| lg` |
| `Input` / `SearchInput` | 32px, 1px border, **2px blue border on focus** | `leftIcon`, `invalid` |
| `Select` / `DropdownMenu` | Popover list with hover bg and checkmarks | `options`, `multi` |
| `ProgressBar` | 8px high, rounded-full, grey track | `value`, `tone` |
| `Checkbox` / `Radio` / `Toggle` | Blue when checked | — |
| `Tooltip` | Dark `#172b4d` bg, white 12px text | `content`, `side` |
| `Modal` / `Drawer` | `shadow-overlay`, 8px radius, dimmed backdrop | `size` |
| `Skeleton` | Same radius as target element | — |

### 4.2 Shared patterns: `src/components/shared/`

| Component | Used for |
|---|---|
| `IssueRow` | Issue type icon + key (`PROJ-123`) + summary + lozenge + avatar. Used in lists, "Assigned to me", search results |
| `IssueCard` | Compact board card: summary, labels, key, priority icon, avatar |
| `StatLegend` | Dot + label + count (donut legend) |
| `ListItem` | Row with leading visual, title, meta, trailing action (meetings, tickets, activity) |
| `Gadget` | `Card` + `CardHeader` + body slot + footer link, with `shadow-card`. Every dashboard widget uses this |
| `EmptyState` | Illustration/icon + title + description + CTA |
| `PriorityIcon` | Highest / High / Medium / Low / Lowest arrows (Lucide `ChevronsUp`, `ChevronUp`, `Equal`, `ChevronDown`, `ChevronsDown`) |
| `IssueTypeIcon` | Task / Bug / Story / Epic as small colored rounded squares |
| `DataTable` | TanStack table wrapper: sticky header, row hover, sort icons, 40px rows |

### 4.3 Layout: `src/components/layout/`

`AppShell`, `Topbar`, `Sidebar` (+ `SidebarItem`, `SidebarGroup`), `Breadcrumbs`, `PageHeader`, `DashboardGrid`.

### 4.4 Charts: `src/components/charts/`

| Component | Notes |
|---|---|
| `DonutChart` | Thinner ring than before, flat segments with 2px white gaps, center total, legend via `StatLegend` |
| `LineAreaChart` | 2 series, 2px lines, 8% opacity fill, faint dashed horizontal gridlines, white tooltip with `shadow-overlay` |
| `BarChart` / `HorizontalBarList` | 8px bars, 2px radius, labels left, count right |

Chart rules: palette only from `--color-data-*`, axis text `text-xs text-text-subtlest`, light gridlines `border` color, always include a legend or direct labels.

### 4.5 Feature components: `src/features/dashboard/components/`

`AssignedToMeGadget`, `StatusOverviewGadget`, `IncomeExpenseGadget`, `InvoiceOverviewGadget`, `MeetingsGadget`, `OpenTicketsGadget`.
These only **compose** primitives and shared patterns. No custom styling beyond layout.

---

## 5. Folder Structure

```
src/
├─ app/
│  ├─ layout.tsx                  # fonts, providers, MotionConfig
│  ├─ globals.css                 # tokens (section 2)
│  └─ (app)/
│     ├─ layout.tsx               # AppShell (Topbar + Sidebar)
│     └─ dashboard/page.tsx       # composes gadgets
├─ components/
│  ├─ ui/                         # primitives (4.1)
│  ├─ shared/                     # composed patterns (4.2)
│  ├─ layout/                     # shell, topbar, sidebar, breadcrumbs
│  └─ charts/                     # chart wrappers
├─ features/
│  └─ dashboard/
│     ├─ components/              # gadgets (4.5)
│     ├─ data/                    # mock data / fetchers
│     └─ types.ts
├─ config/
│  └─ nav.ts                      # topbar links + sidebar groups (icon, label, href)
├─ lib/
│  ├─ utils.ts                    # cn()
│  └─ motion.ts                   # shared motion presets
└─ hooks/                         # useMediaQuery, useDisclosure, etc.
```

Rules:
- One component per file, PascalCase filename, named export, `Props` type at the top.
- Barrel `index.ts` per folder.
- Data never lives in `ui/` or `shared/`; pass via props.
- Navigation, tabs, filters and status → tone mappings are config-driven, not hard-coded in JSX.

---

## 6. Core Code (copy these first)

### `lib/utils.ts`

```ts
import { clsx, type ClassValue } from "clsx";
import { twMerge } from "tailwind-merge";

export const cn = (...inputs: ClassValue[]) => twMerge(clsx(inputs));
```

### `components/ui/Button.tsx`

```tsx
import { cva, type VariantProps } from "class-variance-authority";
import type { LucideIcon } from "lucide-react";
import { cn } from "@/lib/utils";

const button = cva(
  "inline-flex items-center justify-center gap-1.5 rounded-md font-medium whitespace-nowrap transition-colors " +
    "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus disabled:pointer-events-none disabled:opacity-50",
  {
    variants: {
      variant: {
        primary: "bg-primary text-text-inverse hover:bg-primary-hover active:bg-primary-pressed",
        default: "bg-neutral-subtle text-text hover:bg-surface-pressed",
        subtle: "bg-transparent text-text-subtle hover:bg-surface-hover",
        danger: "bg-danger text-text-inverse hover:opacity-90",
        link: "bg-transparent text-primary hover:underline px-0",
      },
      size: { sm: "h-6 px-2 text-xs", md: "h-8 px-3 text-sm", lg: "h-10 px-4 text-sm" },
    },
    defaultVariants: { variant: "default", size: "md" },
  }
);

type Props = React.ButtonHTMLAttributes<HTMLButtonElement> &
  VariantProps<typeof button> & { leftIcon?: LucideIcon };

export function Button({ variant, size, leftIcon: Icon, className, children, ...props }: Props) {
  return (
    <button className={cn(button({ variant, size }), className)} {...props}>
      {Icon && <Icon size={16} strokeWidth={1.75} />}
      {children}
    </button>
  );
}
```

### `components/ui/Card.tsx`

```tsx
import { cva, type VariantProps } from "class-variance-authority";
import { cn } from "@/lib/utils";

const card = cva("rounded-lg border border-border bg-surface", {
  variants: {
    padding: { md: "p-4", sm: "p-3", none: "" },
    interactive: { true: "transition-colors hover:bg-surface-hover cursor-pointer", false: "" },
  },
  defaultVariants: { padding: "md", interactive: false },
});

type CardProps = React.HTMLAttributes<HTMLDivElement> & VariantProps<typeof card>;

export function Card({ padding, interactive, className, ...props }: CardProps) {
  return <div className={cn(card({ padding, interactive }), className)} {...props} />;
}
```

### `components/ui/Lozenge.tsx`

```tsx
import { cva, type VariantProps } from "class-variance-authority";
import { cn } from "@/lib/utils";

const lozenge = cva(
  "inline-flex items-center rounded-sm px-1 py-0.5 text-[11px] font-bold uppercase tracking-wide leading-4",
  {
    variants: {
      tone: {
        success: "",
        warning: "",
        danger: "",
        info: "",
        discovery: "",
        neutral: "",
      },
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
      { tone: "warning", appearance: "bold", class: "bg-warning !text-text" },
      { tone: "neutral", appearance: "bold", class: "bg-text-subtle" },
    ],
    defaultVariants: { tone: "neutral", appearance: "subtle" },
  }
);

type Props = React.HTMLAttributes<HTMLSpanElement> & VariantProps<typeof lozenge>;

export const Lozenge = ({ tone, appearance, className, ...props }: Props) => (
  <span className={cn(lozenge({ tone, appearance }), className)} {...props} />
);
```

### `components/ui/Tabs.tsx` (sliding underline)

```tsx
"use client";
import { motion } from "motion/react";
import { useId } from "react";
import { cn } from "@/lib/utils";

type Item<T extends string> = { value: T; label: string };

export function Tabs<T extends string>({
  items, value, onChange, className,
}: { items: Item<T>[]; value: T; onChange: (v: T) => void; className?: string }) {
  const id = useId();
  return (
    <div role="tablist" className={cn("flex gap-1 border-b border-border", className)}>
      {items.map((item) => {
        const active = item.value === value;
        return (
          <button
            key={item.value}
            role="tab"
            aria-selected={active}
            onClick={() => onChange(item.value)}
            className={cn(
              "relative px-3 py-2 text-sm font-medium transition-colors",
              active ? "text-primary" : "text-text-subtle hover:bg-surface-hover hover:text-text"
            )}
          >
            {item.label}
            {active && (
              <motion.span
                layoutId={`tab-${id}`}
                className="absolute inset-x-0 -bottom-px h-0.5 bg-primary"
                transition={{ duration: 0.15, ease: "easeOut" }}
              />
            )}
          </button>
        );
      })}
    </div>
  );
}
```

### `components/ui/IconButton.tsx`

```tsx
import type { LucideIcon } from "lucide-react";
import { cva, type VariantProps } from "class-variance-authority";
import { cn } from "@/lib/utils";

const iconButton = cva(
  "inline-flex items-center justify-center rounded-md text-text-subtle transition-colors hover:bg-surface-hover " +
    "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus",
  {
    variants: {
      variant: { subtle: "", default: "border border-border bg-surface" },
      size: { sm: "size-6", md: "size-8", lg: "size-10" },
    },
    defaultVariants: { variant: "subtle", size: "md" },
  }
);

type Props = React.ButtonHTMLAttributes<HTMLButtonElement> &
  VariantProps<typeof iconButton> & { icon: LucideIcon; label: string };

export function IconButton({ icon: Icon, label, variant, size, className, ...props }: Props) {
  return (
    <button aria-label={label} title={label} className={cn(iconButton({ variant, size }), className)} {...props}>
      <Icon size={16} strokeWidth={1.75} />
    </button>
  );
}
```

### `lib/motion.ts`

```ts
export const popover = {
  initial: { opacity: 0, scale: 0.97, y: -4 },
  animate: { opacity: 1, scale: 1, y: 0 },
  exit: { opacity: 0, scale: 0.97 },
  transition: { duration: 0.12, ease: "easeOut" },
};

export const fadeIn = {
  initial: { opacity: 0 },
  animate: { opacity: 1 },
  transition: { duration: 0.15 },
};
```

### `config/status.ts` (status → tone map, reused everywhere)

```ts
export const statusTone = {
  "To Do": "neutral",
  "In Progress": "info",
  "In Review": "discovery",
  Done: "success",
  Blocked: "danger",
  Overdue: "danger",
  "Partially Paid": "warning",
  "Fully Paid": "success",
  Draft: "neutral",
} as const;
```

---

## 7. Component Specs

**Topbar:** `h-14 bg-surface border-b border-border px-4`. Nav links are `Button variant="subtle"` with a `ChevronDown`. **Create** is `Button variant="primary"`. Search is a 32px input that widens on focus. Right icons use `IconButton` with a small red dot for unread notifications.

**Sidebar:** `w-60 bg-surface border-r border-border`. Project header (square project icon 32px + name + "Software project" in `text-xs`). `SidebarItem`: `h-8 px-3 rounded-md gap-3` with `font-semibold` labels, hover `bg-surface-hover`, selected `bg-primary-subtle text-primary-subtle-text` plus the 2px blue left indicator (colour marks the selection, not extra weight). Icons are lucide at 20px: `LayoutDashboard`, `MapPinned`, `Users`, `ListChecks`, `CircleAlert`, `MessagesSquare`, `Megaphone`, `ChartColumn`; admin group: `Building2`, `UserCog`, `FileUp`, `ShieldCheck`, `Milestone`.

**Gadget (dashboard widget):** `Card padding="none"`. Header `px-4 py-3` with title `text-base font-semibold`, actions `IconButton` (`Maximize2`, `Ellipsis`). Body `p-4`. Optional footer `px-4 py-3 border-t` with a `Button variant="link"` ("See all").

**Assigned to me (replaces My Tasks):** `IssueRow` list: type icon, key in `text-text-subtle`, summary (truncate), `Lozenge` for status, `Avatar`. Row hover `bg-surface-hover`, 40px height, 1px dividers.

**Status overview (replaces Projects Overview):** `DonutChart` with center total, legend below. Segments map to status tones: In Progress = blue, Completed = green, Not Started = grey.

**Income vs Expense:** `LineAreaChart`, blue (income) and orange (expense), tooltip lists both with colored dots, range select (`Select`) in the header.

**Invoice overview:** rows of label + `Lozenge` count + amount (`tabular-nums`) + 8px `ProgressBar`. Tones: Overdue danger, Not Paid warning, Partially Paid info, Fully Paid success, Draft neutral.

**Meetings:** `ListItem` with provider icon, title, time, `ArrowUpRight` trailing. Footer link "See all meetings".

**Open tickets:** `ListItem` with `Avatar`, name, message (2 lines), `PriorityIcon`, `Button size="sm"` ("Check").

---

## 8. Motion Guidelines (functional, not decorative)

- Durations 120-200ms, `easeOut`. Nothing bounces.
- **Allowed:** popover/dropdown fade+scale, modal fade, tab underline slide, sidebar collapse width, drag shadow on board cards, skeleton shimmer.
- **Avoid:** card lifts, hover scaling, staggered entrances on every page load. Hover feedback = background or border color change only.
- Chart draw-in once on mount, 500ms max.
- Wrap root in `<MotionConfig reducedMotion="user">`.

---

## 9. Interaction and States

Every interactive component defines: **default, hover, focus-visible, pressed, disabled, loading, invalid** (inputs).
- Focus ring: `outline-2 outline-offset-2 outline-focus`.
- Inputs: focus = 2px `border-primary`; invalid = 2px `border-danger`.
- Disabled: `opacity-50` and no pointer events.
- Loading: `Skeleton` matching final shape; buttons show a spinner (`Loader2` with `animate-spin`) and stay the same width.

---

## 10. Accessibility

- Icon-only buttons need `aria-label` (our `IconButton` requires `label`).
- Text contrast ≥ 4.5:1. Never use `text-text-subtlest` for essential text on colored fills.
- Status is never color-only: lozenges always carry text.
- Tabs use `role="tablist"` / `role="tab"`; menus follow the ARIA menu pattern (Base UI primitives under our shadcn `ui/` wrappers for Select, Dropdown, Dialog, Tooltip).
- Charts get an `aria-label` summary or an sr-only table.

---

## 11. Responsive Rules

| Breakpoint | Behavior |
|---|---|
| `< md` | Sidebar → drawer, topbar nav collapses into a menu, 1-column gadgets, tables scroll horizontally. Field app: four tabs + "More" |
| `md` | Sidebar collapsed to icon rail (64px), 2-column gadgets |
| `xl` | Full labeled sidebar, 12-col dashboard grid |

Never fix pixel widths on cards; let the grid size them.

---

## 12. Do / Don't

**Do**
- Use semantic tokens and `cn()` for every class list.
- Add a variant to an existing primitive before creating a new one.
- Keep surfaces white and flat; let status color (lozenges, bars) carry emphasis.
- Use blue only for primary actions, links and selected states, so it stays meaningful.
- Show issue keys, avatars and lozenges in lists. Density is a feature.

**Don't**
- Don't hard-code hex values or magic radii like `rounded-[22px]`.
- Don't use big radii (> 8px), heavy shadows, gradients, or pastel card tints. The only card shadow allowed is `shadow-card`, and only on overview/stat cards.
- Don't use circular icon buttons (avatars and dots are the only circles).
- Don't mix icon libraries on one screen.
- Don't put data fetching or mock data in `ui/` or `shared/`.
- Don't duplicate a component because spacing differs slightly. Add a prop.

---

## 13. New Component Checklist

- [ ] Searched `ui/`, `shared/`, and feature folders for an existing match
- [ ] Uses only semantic tokens (color, radius, shadow, font size)
- [ ] Variants via `cva`, classes merged via `cn`
- [ ] Icons from `lucide-react` at 16 / 20 / 24
- [ ] All states handled (hover, focus, pressed, disabled, loading)
- [ ] Accessible name and role
- [ ] Responsive at `md` and `xl`
- [ ] Exported through the folder `index.ts`

---

## 14. Migration Notes (Panze-style → Jira-style)

If any component was already built from the previous design:

| Old | New |
|---|---|
| `--color-dark` primary | `--color-primary` (blue) |
| `rounded-card` (24px) | `rounded-lg` (8px) |
| `rounded-pill` buttons/tabs | `rounded-md` buttons, underline `Tabs` |
| Pastel `Card tone` | Removed; use white `Card` + `Lozenge` for color |
| Circular `IconButton` | Square `IconButton` |
| `SidebarRail` | Labeled `Sidebar` |
| `PillTabs` | `PageTabs` (filters, sections) or `ChoiceGroup` (form choices) |
| `shadow-card` (flat everywhere) | Border only (`border-border`) — reintroduced as a subtle `shadow-card` for overview cards only (§3) |
| `.app-backdrop` gradient | Removed; `bg-page` |