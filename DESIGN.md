# DESIGN.md — UI System

> Source of truth for every component and page in this project.
> Stack: **Next.js (App Router) · TypeScript · Tailwind CSS · shadcn/ui**. Lives in `frontend/`, and all paths below are relative to it.
> Visual reference: soft, frosted "bento" dashboard — pastel cards, pill controls, dark accents, rounded everything.
> Colors below are sampled by eye from the reference, so tune hex values once in `globals.css` and the whole app follows.

## Mandatory — always, no exceptions

1. **Ponytail is always on.** Write the least code that works. Reuse what exists before writing anything new.
2. **shadcn/ui first.** Every primitive (button, card, input, select, dialog, tabs, tooltip…) comes from shadcn.
   Never hand-roll a component shadcn provides. Customise it with tokens and `cva` variants instead.
3. **Tailwind only.** No CSS modules, styled-components, inline `style={{}}` for design values, or new global CSS
   beyond the tokens in `globals.css`.
4. **No new libraries without admin approval.** Only the libraries in §1 "Approved" may be used. For anything else,
   stop and ask the admin: what it is, why existing components and libraries can't do the job, its size and maintenance.
   Install only after approval.
5. **Plan first.** Present a plan for any new page or component and get approval before building (see `CLAUDE.md`).

---

## 0. The Golden Rule: Reuse Before You Build

Before writing any new UI, go down this list and stop at the first match:

1. Check `src/components/ui/` for a shadcn component that already does it.
2. Check whether the **shadcn registry** has it, and add it with `npx shadcn@latest add <name>`. Official shadcn
   components are pre-approved. They are copied into `ui/`, and their Base UI dependency is installed with them.
3. Check `src/components/shared/` for a composed pattern.
4. Check `src/features/<feature>/components/` for a feature-specific piece.
5. **Extend** (new `variant` / new prop) instead of duplicating.
6. Only if none fit, create a new component **composed from shadcn primitives**, in the lowest layer where it makes sense.

Never hard-code a color, radius, shadow or font size inside a component. Use tokens (section 2).

---

## 1. Libraries

### Approved (use freely)

| Purpose | Package | Why |
|---|---|---|
| Framework | **Next.js** (App Router) + React + TypeScript | — |
| Styling | **Tailwind CSS** | Utilities + tokens (§2) |
| Components | **shadcn/ui** (+ `@base-ui/react`, which current shadcn components are built on) | Accessible primitives we own and theme |
| Icons | **`lucide-react`** | shadcn's default set. Consistent 24px stroke, tree-shakable, looks like the reference |
| Animation | **`motion`** (Framer Motion) | Layout, hover, enter/exit, stagger |
| Class utilities | `cn` (by shadcn; replaces clsx + tailwind-merge) | `cn()` helper, re-exported from `@/lib/utils` |
| Variants | `class-variance-authority` (cva) | Typed component variants (used by shadcn) |
| Charts | **`recharts`** | Area/line/donut/bar. Also what shadcn's `chart` component wraps |
| Server data | **`@tanstack/react-query`** | Caching, refetch, mutations + invalidation. Used only inside hooks |
| Fonts | `next/font` → **Inter**, exposed as `--font-sans` | Built into Next.js, nothing to install |

```bash
npx shadcn@latest init        # sets up Tailwind tokens, cn(), components.json
npx shadcn@latest add button card input select tabs tooltip skeleton badge avatar progress
npm i motion recharts @tanstack/react-query
```

### Requires admin approval (do not install without a yes)

- `@phosphor-icons/react` (alternative icon set, only if Lucide truly lacks an icon)
- `lucide-animated` (animated icons)
- Third-party shadcn registries and any other package not listed under "Approved"

If a need comes up, check §0 first. If nothing fits, ask the admin and explain why the approved stack can't do it.

**Icon rules:** Lucide only by default, stroke width `1.75`, size `18` (inline) / `20` (buttons) / `22` (sidebar). Always import by name (`import { Bell } from "lucide-react"`), never `import *`.

---

## 2. Design Tokens

Put these in `src/app/globals.css`. (Tailwind v4 CSS-first. On v3, map the same names in `tailwind.config.ts > theme.extend`.)

```css
@import "tailwindcss";

@theme {
  /* Font: Inter from next/font sets --font-sans in app/layout.tsx */

  /* Surfaces */
  --color-canvas: #f3f5f9;          /* app shell background */
  --color-surface: #ffffff;         /* cards */
  --color-surface-soft: #f8f9fc;    /* nested items, inputs */
  --color-hairline: #e8ebf1;        /* named hairline: shadcn owns --color-border; use the `border-border` class */

  /* Text */
  --color-ink: #0f172a;             /* headings, primary text */
  --color-ink-muted: #64748b;       /* secondary text */
  --color-ink-subtle: #94a3b8;      /* placeholders, axis labels */

  /* Brand / action */
  --color-dark: #0f1419;            /* active pills, active nav, primary buttons */
  --color-dark-foreground: #ffffff;

  /* Pastel card tints (task cards, tiles) */
  --color-tint-peach: #fdeee0;
  --color-tint-sky: #e9f1fc;
  --color-tint-lilac: #f6e8fa;
  --color-tint-mint: #e8f7ee;

  /* Data / status */
  --color-data-orange: #ea8a2e;
  --color-data-blue: #4f86f0;
  --color-data-purple: #6b21c8;
  --color-data-red: #e0524e;
  --color-data-green: #3fae49;
  --color-data-yellow: #f2c233;
  --color-track: #e4e6eb;           /* progress/donut empty track */

  /* Radius */
  --radius-pill: 9999px;
  --radius-card: 1.5rem;            /* 24px, main cards */
  --radius-item: 1rem;              /* 16px, nested items */
  --radius-shell: 1.75rem;          /* 28px, app shell */

  /* Shadows (very soft) */
  --shadow-card: 0 1px 2px rgb(15 23 42 / 0.04), 0 8px 24px -12px rgb(15 23 42 / 0.08);
  --shadow-pop: 0 12px 32px -12px rgb(15 23 42 / 0.18);
}

/* shadcn/ui theme variables, pointed at our tokens so stock shadcn components match the design.
   `shadcn init` writes its own defaults here; replace them with this mapping. */
:root {
  --background: var(--color-canvas);
  --foreground: var(--color-ink);
  --card: var(--color-surface);
  --card-foreground: var(--color-ink);
  --popover: var(--color-surface);
  --popover-foreground: var(--color-ink);
  --primary: var(--color-dark);
  --primary-foreground: var(--color-dark-foreground);
  --secondary: var(--color-surface-soft);
  --secondary-foreground: var(--color-ink);
  --muted: var(--color-surface-soft);
  --muted-foreground: var(--color-ink-muted);
  --accent: var(--color-surface-soft);
  --accent-foreground: var(--color-ink);
  --destructive: var(--color-data-red);
  --border: var(--color-hairline);
  --input: var(--color-hairline);
  --ring: var(--color-dark);
  --radius: var(--radius-item);
  --chart-1: var(--color-data-orange);
  --chart-2: var(--color-data-blue);
  --chart-3: var(--color-data-purple);
  --chart-4: var(--color-data-green);
  --chart-5: var(--color-data-yellow);
}

/* Page backdrop: warm-to-cool gradient seen behind the shell */
.app-backdrop {
  background: linear-gradient(135deg, #f0b27a 0%, #c9b8b0 30%, #8fa6d8 65%, #4a6fd8 100%);
}
```

### Typography scale

| Role | Classes |
|---|---|
| Page title | `text-4xl font-medium tracking-tight text-ink` |
| Page eyebrow/subtitle | `text-base text-ink-muted` |
| Card title | `text-lg font-medium text-ink` |
| Item title | `text-sm font-semibold text-ink` |
| Body / meta | `text-xs text-ink-muted` |
| Numbers / KPIs | `text-sm font-medium tabular-nums` |

### Spacing

Base unit 4px. Card padding `p-5` (compact `p-4`). Gap between cards `gap-4`. Gap inside cards `gap-3`. Shell padding `p-6`.

---

## 3. Layout Anatomy

```
┌ app-backdrop ────────────────────────────────────────────┐
│ ┌ AppShell (rounded-shell, bg-canvas/90, backdrop-blur) ┐│
│ │ Topbar: Logo | PillTabs (centered) | actions + user   ││
│ │ ┌────┬─────────────────────────────────────────────┐  ││
│ │ │Rail│ PageHeader (eyebrow + title)   SearchInput  │  ││
│ │ │    │ ┌────────┬───────────────────┬───────────┐  │  ││
│ │ │    │ │ Col 1  │ Col 2 (2 cards    │ Col 3     │  │  ││
│ │ │    │ │ tasks  │ + wide card below)│ side lists│  │  ││
│ │ └────┴─┴────────┴───────────────────┴───────────┴──┘  ││
│ └────────────────────────────────────────────────────────┘│
└──────────────────────────────────────────────────────────┘
```

- Sidebar is an **icon rail** (no labels), vertical stack of 44px circular buttons; active = dark filled circle.
- Content grid: `grid grid-cols-12 gap-4`. Desktop split ≈ `3 / 6 / 3`. Tablet: 2 cols. Mobile: 1 col, rail becomes bottom nav.
- Cards are the only containers. No raw divs with backgrounds on the page.

---

## 4. Component Catalog

Every component below is built once, then reused with props/variants.

### 4.1 Primitives — `src/components/ui/`

**Source** says where each primitive comes from. *shadcn* means install it with `npx shadcn@latest add` and customise
it by adding `cva` variants inside the generated file. *on shadcn* means a thin wrapper composed from a shadcn
component. Never write one of these from scratch.

| Component | Source | Description | Variants / props |
|---|---|---|---|
| `Card` | shadcn `card` | White rounded container with soft shadow | `padding: md \| sm`, `tone: default \| peach \| sky \| lilac \| mint` |
| `CardHeader` | shadcn `card` | Title on left, action slot on right | `title`, `actions` |
| `Button` | shadcn `button` | Standard button | `variant: dark \| outline \| ghost`, `size`, `leftIcon` |
| `IconButton` | on shadcn `Button` | Circular icon-only button | `variant: outline \| dark \| ghost`, `size: sm \| md \| lg` |
| `PillTabs` | on shadcn `tabs` | Rounded segmented control (Today / This Week…) | `value`, `onChange`, `items`, `size` |
| `SearchInput` | on shadcn `input` | Pill input with leading icon | `placeholder`, `shortcut?` |
| `Avatar` | shadcn `avatar` | Round image w/ fallback initials | `size`, `src`, `name` |
| `ProgressBar` | on shadcn `progress` | Thick rounded bar on grey track | `value`, `color: purple \| red \| blue \| green \| yellow` |
| `Badge` | shadcn `badge` | Tiny status chip | `tone` |
| `Select` | shadcn `select` | Pill dropdown with count chip | `leading?`, `options` |
| `Tooltip` | shadcn `tooltip` | Floating dark/white tooltip (chart + hover) | — |
| `Skeleton` | shadcn `skeleton` | Loading placeholder, same radius as target | — |

Need something else (dialog, sheet, dropdown-menu, table, form, toast/sonner, calendar…)? Add it from the shadcn registry. Don't build it yourself.

### 4.2 Shared patterns — `src/components/shared/`

| Component | Used for |
|---|---|
| `StatLegend` | Dot + label + value row (donut legend: In Progress: 14) |
| `ListItemCard` | Rounded item with title, subtitle, trailing action (meetings, tickets) |
| `SectionLink` | "See All Meetings >" text link |
| `EmptyState` | Icon + message + optional CTA |
| `ChartCard` | `Card` + `CardHeader` + chart slot + filter/expand buttons |

### 4.3 Layout — `src/components/layout/`

`AppShell`, `SidebarRail`, `Topbar`, `PageHeader`, `DashboardGrid`.

### 4.4 Charts — `src/components/charts/`

| Component | Notes |
|---|---|
| `DonutChart` | Thick ring, rounded segments, grey track for remaining, legend via `StatLegend` |
| `AreaLineChart` | Two series, gradient fill under line (orange / blue), dashed vertical cursor, dot on hover, floating tooltip |
| `HorizontalBarList` | Label + count + amount rows with `ProgressBar` (Invoice Overview) |

Chart rules: no gridlines (or very faint), axis text `text-xs text-ink-subtle`, smooth `monotone` curves, series colors only from `--color-data-*`.

### 4.5 Feature components — `src/features/dashboard/components/`

`TasksCard`, `TaskItem`, `ProjectsOverviewCard`, `IncomeExpenseCard`, `InvoiceOverviewCard`, `MeetingsCard`, `TicketsCard`.
These only **compose** primitives and shared patterns. They contain no raw styling beyond layout.

---

## 5. Folder Structure

Organised **by feature** (business area), and the features match the FastAPI routers. Routes stay thin.
**TSX = view, hook = logic.**

```
frontend/src/
├─ app/                              # ROUTING ONLY
│  ├─ layout.tsx                     # fonts, QueryClientProvider, MotionConfig
│  ├─ globals.css                    # tokens (section 2)
│  ├─ (auth)/login/page.tsx          # → <LoginScreen />
│  ├─ (staff)/layout.tsx             # AppShell for leader/admin
│  ├─ (staff)/dashboard/page.tsx     # → <DashboardScreen />
│  ├─ (staff)/booths/[id]/page.tsx   # → <BoothDetailScreen id={id} />
│  └─ (field)/m/…                    # field app
├─ features/
│  └─ <feature>/                     # auth, dashboard, booths, tasks, issues, people, messages, announcements, reports, admin
│     ├─ api.ts                      # endpoint calls for this feature (uses lib/api.ts)
│     ├─ hooks/                      # ALL logic: useDashboard.ts, useLoginForm.ts, useResolveIssue.ts
│     ├─ components/                 # JSX only: DashboardScreen.tsx, AttentionCard.tsx
│     └─ types.ts                    # types mirroring the FastAPI response models
├─ components/
│  ├─ ui/                            # shadcn primitives (4.1)
│  ├─ shared/                        # composed patterns (4.2)
│  ├─ layout/                        # shell, rail, topbar
│  └─ charts/                        # chart wrappers
├─ config/nav.ts                     # sidebar + topbar items (icon + href + permission)
├─ lib/
│  ├─ api.ts                         # fetch wrapper: credentials, X-CSRF-Token, errors
│  ├─ query-client.ts                # TanStack Query client
│  ├─ utils.ts                       # cn()
│  └─ motion.ts                      # shared animation presets
└─ hooks/                            # generic hooks only (useMediaQuery, useDebounce)
```

### View / logic split (mandatory)
- `app/**/page.tsx` renders exactly one feature `…Screen` component. No logic, no fetching, no state.
- Component `.tsx` files are JSX only. They call one hook (or receive props) and render. No `fetch`, no `useQuery`,
  no business rules in components.
- Hooks hold everything else: data (`useQuery` / `useMutation` + `invalidateQueries`), form state, handlers, derived
  values. A hook returns plain values and callbacks ready to render.
- The data path is always `component → feature hook → feature api.ts → lib/api.ts`.
- A feature may import from `components/`, `lib/`, `hooks/`, `config/`, but **never from another feature's
  internals**. If two features need it, move it up to `components/shared` or `lib/`.

Rules:
- One component per file, named export, `Props` type at the top. Filenames: shadcn files in `components/ui/` keep the
  kebab-case names shadcn generates (`button.tsx`, `icon-button.tsx`). Everything outside `ui/` uses PascalCase,
  and hooks use `useCamelCase.ts`.
- `components.json` (created by `shadcn init`) is the source of truth for aliases (`@/components`, `@/lib/utils`).
- Add an `index.ts` barrel per folder (`ui/index.ts`).
- Data never lives inside a UI component. Pass via props.
- Navigation, tabs and filters are config-driven (`config/nav.ts`), not hard-coded JSX.

---

## 6. Core Code (copy these first)

### `lib/utils.ts` (generated by `shadcn init`; don't rewrite it)

```ts
export { cn } from "cn"
```

Always import `cn` from `@/lib/utils` in our own code.

### `components/ui/card.tsx` (generated by `npx shadcn@latest add card`, then extended)

Keep shadcn's `CardHeader`, `CardTitle`, `CardContent`… as generated. Only add our variants to `Card`:

```tsx
import { cva, type VariantProps } from "class-variance-authority";
import { cn } from "@/lib/utils";

const cardVariants = cva("rounded-card border border-border/60 shadow-card text-card-foreground", {
  variants: {
    tone: {
      default: "bg-surface",
      peach: "bg-tint-peach",
      sky: "bg-tint-sky",
      lilac: "bg-tint-lilac",
      mint: "bg-tint-mint",
    },
    padding: { md: "p-5", sm: "p-4", none: "" },
  },
  defaultVariants: { tone: "default", padding: "md" },
});

function Card({ tone, padding, className, ...props }: React.ComponentProps<"div"> & VariantProps<typeof cardVariants>) {
  return <div data-slot="card" className={cn(cardVariants({ tone, padding }), className)} {...props} />;
}
```

### `components/ui/icon-button.tsx` (composed on shadcn `Button`)

```tsx
"use client";
import { motion } from "motion/react";
import type { LucideIcon } from "lucide-react";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

const MotionButton = motion.create(Button);

const sizes = { sm: "size-8", md: "size-10", lg: "size-11" } as const;
// "dark" is shadcn's `default` variant, because --primary maps to --color-dark (§2)
const variants = { outline: "outline", dark: "default", ghost: "ghost" } as const;

type Props = Omit<React.ComponentProps<typeof MotionButton>, "children" | "size" | "variant"> & {
  icon: LucideIcon;
  label: string;
  variant?: keyof typeof variants;
  size?: keyof typeof sizes;
};

export function IconButton({ icon: Icon, label, variant = "outline", size = "md", className, ...props }: Props) {
  return (
    <MotionButton
      aria-label={label}
      variant={variants[variant]}
      size="icon"
      whileHover={{ scale: 1.06 }}
      whileTap={{ scale: 0.94 }}
      className={cn("rounded-pill", sizes[size], className)}
      {...props}
    >
      <Icon size={18} strokeWidth={1.75} />
    </MotionButton>
  );
}
```

### `components/ui/pill-tabs.tsx` (composed on shadcn `Tabs`, sliding active pill)

shadcn `Tabs` (Base UI) provides the roles, keyboard navigation and focus handling. We only restyle it and add the slide.

```tsx
"use client";
import { motion } from "motion/react";
import { useId } from "react";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { cn } from "@/lib/utils";

type Item<T extends string> = { value: T; label: string };

export function PillTabs<T extends string>({
  items, value, onChange, className,
}: { items: Item<T>[]; value: T; onChange: (v: T) => void; className?: string }) {
  const id = useId();
  return (
    <Tabs value={value} onValueChange={(v) => onChange(v as T)}>
      <TabsList className={cn("h-auto gap-2 bg-transparent p-0", className)}>
        {items.map((item) => (
          <TabsTrigger
            key={item.value}
            value={item.value}
            className="relative rounded-pill border border-border px-4 py-2 text-xs font-medium text-ink
                       hover:bg-surface-soft data-active:border-transparent data-active:bg-transparent
                       data-active:text-dark-foreground data-active:shadow-none"
          >
            {item.value === value && (
              <motion.span
                layoutId={`pill-${id}`}
                className="absolute inset-0 rounded-pill bg-dark"
                transition={{ type: "spring", stiffness: 500, damping: 36 }}
              />
            )}
            <span className="relative z-10">{item.label}</span>
          </TabsTrigger>
        ))}
      </TabsList>
    </Tabs>
  );
}
```

### `lib/motion.ts`

```ts
export const fadeUp = {
  initial: { opacity: 0, y: 12 },
  animate: { opacity: 1, y: 0 },
  transition: { duration: 0.35, ease: [0.22, 1, 0.36, 1] },
};

export const stagger = {
  animate: { transition: { staggerChildren: 0.06 } },
};
```

---

## 7. Component Specs (from the reference)

**Card** — radius 24px, 1px soft border, `shadow-card`, `p-5`. Title row: title left, circular `IconButton` right (`Plus`, `ArrowUpRight`, `SlidersHorizontal`, `Calendar`).

**Topbar** — logo left; `PillTabs` centered (Today · This Week · This Month · Reports); right: 4 outline `IconButton`s (`Mail`, `Bell`, `CircleHelp`, `Settings`) with a tiny red notification dot on Mail/Bell, then `Avatar` + name + role.

**SidebarRail** — vertical, `gap-3`, 44px circles. Active: `bg-dark text-white`. Inactive: `text-ink-muted hover:bg-surface`. Suggested icons: `LayoutGrid`, `CalendarDays`, `ShoppingBag`, `ClipboardList`, `CheckSquare`, `Layers`, `Library`, `MessageSquare`, `Users`, `FolderOpen`, `CircleHelp`, `Settings`.

**SearchInput** — pill, height 48px, `bg-surface/70`, border, leading `Search` icon, placeholder `text-ink-subtle`.

**TaskItem** — `Card tone=…` with `padding=sm`, app/brand icon top-left, circular check (`CircleCheck`) top-right, title `font-semibold`, 2-line description `text-xs text-ink-muted`. Hover: lift `y: -2`. Cycle tones peach → sky → lilac → mint.

**Select (On Going Tasks)** — pill, count chip (`12`) in a small grey circle, chevron right (`ChevronDown`).

**DonutChart** — ring thickness ≈ 28% of radius, segments orange/blue, rest grey track, rounded caps. Legend below with 8px colored dots.

**AreaLineChart** — blue + orange smooth lines, 10–15% gradient fill, dashed vertical crosshair, white dot with colored stroke on hover, tooltip = small white rounded box with colored dots.

**Invoice rows** — label left, `count | amount` right (`tabular-nums`), `ProgressBar` h-6 rounded-full on `track`. Colors: Overdue purple, Not Paid red, Partially Paid blue, Fully Paid green, Draft yellow.

**ListItemCard (meetings / tickets)** — `bg-surface-soft` or white with border, radius 16px. Meeting: label, title, time, provider icon (Meet / Zoom), `ArrowUpRight` top-right. Ticket: avatar + name + 2-line message + small pill `Check >`.

---

## 8. Motion Guidelines

- **Page load:** cards `fadeUp` with `stagger` (60ms). Max 400ms each.
- **Hover:** buttons scale 1.05; cards lift 2px with shadow-pop. Never both on the same element.
- **Tabs/pills:** shared `layoutId` sliding highlight (see `PillTabs`).
- **Numbers:** count-up on first view for KPIs (optional, `motion` `animate()`).
- **Charts:** draw-in on mount (Recharts `isAnimationActive`, 600–800ms).
- Respect `prefers-reduced-motion`: wrap with `<MotionConfig reducedMotion="user">` in the root layout.
- Keep it subtle. If an animation draws attention to itself, tone it down.

---

## 9. Interaction & States

Every interactive component must define: **default, hover, focus-visible, active/pressed, disabled, loading**.
- Focus ring: `outline-2 outline-offset-2 outline-dark`.
- Disabled: `opacity-50 pointer-events-none`.
- Loading: use `Skeleton` with the same radius as the real element, never spinners inside cards.

---

## 10. Accessibility

- Icon-only buttons always get `aria-label` (our `IconButton` requires `label`).
- Text contrast ≥ 4.5:1. Don't put `ink-subtle` on tinted cards for essential text.
- Color is never the only status signal: pair with text (invoice labels) or icon.
- Tabs use `role="tablist"` / `role="tab"`; charts get a text summary via `aria-label` or sr-only table.

---

## 11. Responsive Rules

| Breakpoint | Behavior |
|---|---|
| `< md` | Single column, rail → bottom nav, Topbar tabs scroll horizontally |
| `md` | 2 columns (tasks + overview / side lists below) |
| `xl` | Full 3-zone layout (3 / 6 / 3) |

Use `container`-style max width `max-w-[1440px]` on the shell. Never fix pixel widths on cards; let the grid size them.

---

## 12. Do / Don't

**Do**
- Use tokens and `cn()` for every class list.
- Add a variant to an existing primitive before creating a new one.
- Keep cards pastel and quiet; let data colors carry emphasis.
- Keep dark (`--color-dark`) reserved for the single active/primary element in a group.

**Don't**
- Don't hard-code hex values or `rounded-[22px]`-style magic numbers.
- Don't mix icon libraries inside one screen.
- Don't add heavy shadows, gradients on cards, or borders thicker than 1px.
- Don't put data fetching or mock data inside `components/ui` or `components/shared`.
- Don't duplicate a component because the spacing is slightly different. Add a prop.
- Don't hand-build a component that shadcn already has, and don't install any package outside §1 "Approved" without admin approval.
- Don't write CSS outside Tailwind classes and the `globals.css` tokens.

---

## 13. New Component Checklist

- [ ] Plan presented and approved before building
- [ ] Searched `ui/`, `shared/`, and feature folders for an existing match
- [ ] Checked the shadcn registry; built on a shadcn primitive if one fits
- [ ] No new dependency (or the admin approved it and it was added to §1)
- [ ] Uses only tokens (colors, radius, shadow, font size)
- [ ] Variants via `cva`, className merged via `cn`
- [ ] Icons from `lucide-react` with standard size/stroke
- [ ] All states handled (hover, focus, disabled, loading)
- [ ] Accessible name/role set
- [ ] Responsive at `md` and `xl`
- [ ] Exported through the folder `index.ts`