# DESIGN.md — BoothOps UI System

> Source of truth for every page and component in this project.
> Stack: **Next.js (App Router) · TypeScript · Tailwind CSS v4 · shadcn/ui on Base UI**.
> Colors come from the original palette (blue primary, Atlassian-style neutrals and status colors).
> Shape, depth, typography, components and rules follow the Hiretivo system: crisp, bordered, flat, rounded, confident.
> Change a token in `globals.css` and the whole app follows. Change a rule here first, then the code (section 15).

---

## 1. Visual Theme & Atmosphere

BoothOps is a field-operations app used by staff on desktop and by field workers on phones. The look is clean and professional: white surfaces on a very light grey page, a confident blue primary, and structure created by **1px borders and whitespace, never shadows**. Headings are bold with tight letter-spacing; body text is neutral and readable. Status is shown with colored pill badges.

**Key characteristics**

- Inter everywhere. Headings 600–700 with tight negative letter-spacing. Body 400–500.
- Blue primary (`#0c66e4`) with white text for the one main action on a screen.
- Outlined secondary buttons (white, grey border). Never fill secondary actions.
- Rounded shapes: 8px controls, 12px cards and modals, full pills for badges.
- **No shadows anywhere.** Depth = border + background step (`page` → `surface`).
- Light mode only. No dark mode.
- Subtle grid pattern on hero areas only (login, empty full-page states, field home header).
- Dense where data lives (lists, rows), airy where a person decides (forms, cards, modals).

---

## 2. Color Palette & Roles

Shared colors retain the original system. Use the token, never the hex; the Booth map has the scoped palette below.

### Primary (blue)

| Token | Hex | Role |
|---|---|---|
| `primary` | `#0c66e4` | Primary buttons, links, focus border, selected state |
| `primary-hover` | `#0055cc` | Hover on primary |
| `primary-pressed` | `#09326c` | Active/pressed on primary |
| `primary-subtle` | `#e9f2ff` | Selected nav item, selected row, selected choice |
| `primary-subtle-text` | `#0055cc` | Text on `primary-subtle` |
| `focus` | `#388bff` | Keyboard focus outline |

### Surfaces and borders

| Token | Hex | Role |
|---|---|---|
| `page` | `#f7f8f9` | App background behind cards |
| `surface` | `#ffffff` | Cards, topbar, sidebar, modals, inputs |
| `surface-hover` | `#f1f2f4` | Hover on rows, items, ghost buttons |
| `surface-pressed` | `#dcdfe4` | Pressed state |
| `border` | `#dcdfe4` | Every default border and divider |
| `border-strong` | `#b3b9c4` | Card hover border, emphasized dividers |

### Text

| Token | Hex | Role |
|---|---|---|
| `text` | `#172b4d` | Headings, primary text, labels |
| `text-subtle` | `#44546f` | Body descriptions, secondary text, icons |
| `text-subtlest` | `#626f86` | Meta, placeholders, axis labels |
| `text-disabled` | `#8993a4` | Disabled text |
| `text-inverse` | `#ffffff` | Text on primary / bold fills |

### Status (bold = fills and dots, subtle = badge background and text)

| Tone | Bold | Subtle bg | Subtle text |
|---|---|---|---|
| success | `#1f845a` | `#dcfff1` | `#216e4e` |
| warning | `#f5cd47` | `#fff7d6` | `#7f5f01` |
| danger | `#c9372c` | `#ffeceb` | `#ae2e24` |
| info | `#0c66e4` | `#e9f2ff` | `#0055cc` |
| discovery (purple) | `#6e5dc6` | `#f3f0ff` | `#5e4db2` |
| neutral | — | `#f1f2f4` | `#44546f` |

The Booth map has its own subtle palette for tiles and legend swatches. Other status indicators keep the shared tones above.

| Booth health | Background | Text and indicator |
|---|---|---|
| Good | `booth-map-good` `#dcfce7` | `booth-map-good-text` `#166534` |
| Attention | `booth-map-attention` `#fef3c7` | `booth-map-attention-text` `#92400e` |
| Critical | `booth-map-critical` `#fee2e2` | `booth-map-critical-text` `#991b1b` |

Tile hover backgrounds are a subtle mix of each background and its text colour. The map uses no shadows or hover scaling.
The Booth map keeps a wrapping tile grid and small rounded-square swatches in its bottom legend.

### Data viz

`data-blue #1d7afc` · `data-teal #2898bd` · `data-green #22a06b` · `data-yellow #e2b203` · `data-orange #faa53d` · `data-red #e34935` · `data-purple #8270db` · `data-gray #8590a2` · `track #ebecf0` (empty progress / donut track)

### Color rules

- Blue is only for primary actions, links, focus and selected states, so it stays meaningful.
- Status color carries emphasis in lists; surfaces stay white.
- Never use arbitrary shades. If a new color is truly needed, add a token first.

---

## 3. Typography

Font: **Inter** via `next/font`. Fallbacks: `ui-sans-serif, system-ui, sans-serif`. No other fonts.

### Hierarchy

| Role | Size | Weight | Line height | Letter spacing | Usage |
|---|---|---|---|---|---|
| Display | 3.5rem (56px) | 700 | 1.2 | -0.02em | Login / landing hero only |
| Page title | 1.75rem (28px) | 700 | 1.3 | -0.015em | One per page |
| Section title | 1.25rem (20px) | 600 | 1.4 | -0.01em | Section headings on a page |
| Card title | 1rem (16px) | 600 | 1.5 | -0.005em | Card and gadget headers |
| Body | 0.875rem (14px) | 400 | 1.6 | 0 | Default text in the app |
| Body-lg | 1rem (16px) | 400 | 1.7 | 0 | Lead paragraphs, text inputs on phones |
| Caption | 0.75rem (12px) | 400–500 | 1.5 | 0 | Meta, helper text, timestamps |
| Label | 0.75rem (12px) | 500 | 1.5 | 0.05em | Badges, overlines (uppercase) |

### Principles

- Weight 600–700 for headings. **700 is the maximum**; never 800+.
- Tight negative letter-spacing on headings only; body is 0.
- Line-height never below 1.1.
- `tabular-nums` on every number (counts, dates, KPIs, table columns).
- App body is 14px (data-dense UI). On phones, text inputs are 16px to stop iOS zoom.

### Tailwind classes

```
Display:        font-bold text-5xl md:text-6xl leading-tight tracking-tight
Page title:     font-bold text-2xl md:text-[28px] leading-snug tracking-tight text-text
Section title:  font-semibold text-xl leading-snug tracking-tight text-text
Card title:     font-semibold text-base leading-normal text-text
Body:           text-sm leading-relaxed text-text
Body muted:     text-sm leading-relaxed text-text-subtle
Caption:        text-xs text-text-subtle
Label:          font-medium text-xs uppercase tracking-wider text-text-subtlest
Numbers:        tabular-nums
```

---

## 4. Shape, Depth & Spacing

### Radius scale (the only radii allowed)

| Token | Value | Tailwind | Use |
|---|---|---|---|
| `radius-control` | 8px | `rounded-lg` | Buttons, inputs, selects, tabs, list items, nav items |
| `radius-booth-tile` | 10px | `rounded-booth-tile` | Booth map tiles only |
| `radius-card` | 12px | `rounded-xl` | Cards, modals, drawers, popovers, menus |
| `radius-pill` | 9999px | `rounded-full` | Status badges, filter pills, avatars, dots, progress bars |
| `radius-sm` | 4px | `rounded` | Checkboxes and Booth map legend swatches |

Pills are never used on inputs or cards.

### Depth

| Level | Treatment | Use |
|---|---|---|
| 0 Flat | No border, `bg-page` | Page background |
| 1 Border | `border border-border bg-surface` | Cards, inputs, sections, popovers, menus |
| 2 Overlay | Level 1 + `bg-black/50` backdrop | Modals, drawers |

**No shadows.** No `shadow-*` classes, no shadow tokens. Dropdowns and popovers separate from the page with a border (`border-border-strong` when floating over content). A dragged card gets `border-primary`, not a shadow.

### Spacing

- 4px base unit, standard Tailwind scale. 8px grid for layout.
- Page padding `p-6` (`p-4` on phones). Card padding `p-6` (`p-4` for compact cards and list gadgets). Gap between cards `gap-4`.
- List row height 48px (compact lists 40px). Control height 40px default.

---

## 5. Component Stylings

### Buttons

**Primary (blue)** — the one main action on a screen
- Bg `primary`, text `text-inverse`, weight 500, 14px, radius 8px, no border
- Padding `px-5 py-2.5` (height 40px)
- Hover `primary-hover` · Active `primary-pressed` · Focus: 2px `focus` outline, 2px offset
- No shadow, no gradient

**Secondary (outlined)**
- Bg `surface`, text `text`, weight 500, 14px, `border border-border`, radius 8px
- Hover `surface-hover` · Active `surface-pressed`

**Ghost** — toolbar and tertiary actions: transparent, `text-text-subtle`, hover `surface-hover`
**Destructive** — `danger` fill, white text; use only for confirm-delete. Hover `opacity-90`
**Link** — `text-primary`, hover underline, no padding

| Size | Height | Padding | Font | Use |
|---|---|---|---|---|
| `xs` | 24px | `px-2` | 12px | Inline row actions |
| `sm` | 32px | `px-3` | 12–13px | Small actions, dense toolbars |
| `default` | 40px | `px-5` | 14px | Standard |
| `lg` | 48px | `px-6` | 16px | Prominent CTAs, field app primary action |
| `icon` | 40×40 | — | — | Icon-only (square, rounded-lg) |

Icon buttons are **rounded squares** (8px radius), never circles. Always need an accessible label.

### Input fields

- Height 40px, radius 8px, `bg-surface`, `border border-border`
- Focus: `border-primary ring-2 ring-primary/20` (replaces the old 2px border)
- Invalid: `border-danger ring-2 ring-danger/20`
- Placeholder `text-subtlest` · Disabled `opacity-50`
- Left icon optional (16px, `text-subtlest`)
- Phones: 16px text

### Cards & containers

- Radius 12px, `border border-border`, `bg-surface`, padding 24px (16px compact)
- No shadow. Interactive cards: hover `border-border-strong`, optional `bg-surface-hover`
- Card header: title left, actions right, optional bottom border

### Badges, pills and status

- **Status badge**: pill (`rounded-full`), `px-2.5 py-0.5`, 12px weight 500, subtle tone bg + subtle text. Always carries text (status is never color-only)
- **Filter pill / feature pill**: `bg-page`, `border border-border`, `rounded-full`, `px-3.5 py-1.5`, 14px weight 500, optional 16px icon left
- **Neutral tag**: `bg-neutral-subtle text-neutral-subtle-text rounded-full px-3 py-1 text-sm font-medium`
- Bold appearance (solid fill, white text) only for counts on dark moments such as notification dots

### Tabs

- Underline tabs for page sections and list filters (`PageTabs`): 2px `primary` indicator slides between tabs, `border-b border-border` under the row
- The Operations board uses the segmented `PageTabs` variant: a `surface-sunken` track, muted inactive labels, and a white active pill. Tabs show a slim ring only on `:focus-visible`.
- Inactive `text-text-subtle`, hover `text-text`, active `text-primary`
- Form choices use `ChoiceGroup` (compact button group, selected = `primary-subtle` + `primary` border)

### Operations board

- Kanban columns use borderless `surface-sunken` panels with a 12px radius, 8px padding, a normal-case 12px semibold header, and a 520px independently scrolling body. Below 1024px columns scroll and snap horizontally.
- Operations board cards use 12px padding, an 8px radius, a white surface and the lightest border. They stay white on hover; hover uses a darker border and a very faint `--shadow-card`. This hover shadow and the drag preview's `--shadow-overlay` are the board's narrow shadow exception. At rest cards and tabs have no shadow.
- Card actions overlay the top-right corner as labeled icon buttons on hover or focus; touch shows a menu. Empty columns show a message until dragging, then a dashed drop slot. Focus rings appear only with `:focus-visible`.

### Modals, drawers, popovers

- Radius 12px, `border border-border`, `bg-surface`, **no shadow**
- Overlay `bg-black/50`
- Header title 20px/600, body padding 24px, footer right-aligned buttons (secondary left of primary)
- Phones: modals become bottom sheets (top corners 12px)

### Navigation

- **Topbar**: white, `h-14`, sticky, `border-b border-border`. Nav links weight 500, `text-text-subtle`, hover/active `text-text`. CTA is the blue primary button.
- **Sidebar**: 240px, white, `border-r border-border`. Items `h-10 px-3 rounded-lg gap-3`, icon 20px + label 14px weight 600. Selected: `bg-primary-subtle text-primary-subtle-text`. Hover `surface-hover`. Group headings are Label style. Collapses to a 64px icon rail.
- Breadcrumbs: 12–14px, `text-text-subtle`, current page `text-text`

### Lists and rows (replaces data-table libraries)

- A `Card` with `padding="none"`; rows share one column template per list (e.g. `TASK_COLUMNS`)
- Row: 48px, `px-4`, `border-b border-border` (last row none), hover `surface-hover`
- Stacks to a card-per-row layout on phones. No table library.

### Grid background pattern (hero areas only)

```css
background-image:
  linear-gradient(rgba(0, 0, 0, 0.04) 1px, transparent 1px),
  linear-gradient(90deg, rgba(0, 0, 0, 0.04) 1px, transparent 1px);
background-size: 64px 64px;
```

Use on login, full-page empty states and the field home header. Not on working screens.

### Avatars, progress, charts

- Avatar: round, initials fallback, sizes `xs/sm/md/lg`, stacked group with `+N`
- ProgressBar: 8px high, `rounded-full`, `track` color, fill by tone
- Charts: palette only from `data-*` tokens, flat segments with 2px white gaps, 2px lines, faint dashed gridlines, axis text 12px `text-subtlest`, legend or direct labels always, tooltip is a bordered white card (no shadow)

---

## 6. Layout

```
┌ Topbar (h-14, bg-surface, border-b) ───────────────────────────────┐
│ Logo · nav links · [ Create ]            │ Search │ 🔔 ? Avatar     │
├ Sidebar (w-60) ┬ Main (bg-page, p-6) ──────────────────────────────┤
│ Project header │ Breadcrumbs                                       │
│ ─ Group        │ Page title                        [Actions]       │
│   Item         │ Tabs (underline)                                  │
│   Item         │ ┌ Card ┬ Card ┬ Card ┐  (flat, bordered)          │
│ [Collapse «]   │ └──────┴──────┴──────┘                            │
└────────────────┴───────────────────────────────────────────────────┘
```

- Main content max width `1440px`. Breadcrumbs → title row (actions right) → tabs → content.
- Dashboard grid: `grid grid-cols-12 gap-4`. Cards span 4, 6, 8 or 12. Phones: 1 column.
- **Field app**: same `AppShell` frame (`FieldShell` + `FieldTopbar`, driven by `fieldNav`), same tokens. Full-width `banner` slot under the topbar carries the offline notice. Sections: Home, My booths, Tasks, Daily update, Report issue, Messages, Me. Phone bottom bar = Home, Tasks, Messages, Me; the rest sit behind "More".

### Breakpoints

| Name | Width | Behavior |
|---|---|---|
| Mobile | `< md` (<768px) | 1 column, sidebar → drawer, bottom bar for field app, lists stack |
| Tablet | `md` | Sidebar collapses to 64px rail, 2-column grid |
| Desktop | `xl` | Full labeled sidebar, 12-col grid |

Never fix pixel widths on cards; let the grid size them.

---

## 7. Libraries

Only what is installed and approved (CLAUDE.md rule 2). Anything else needs admin approval first.

| Purpose | Package | Notes |
|---|---|---|
| Components | **shadcn/ui on Base UI** (`@base-ui/react`, style base-nova) | Not Radix. Check the generated file in `components/ui/` for prop and `data-*` names |
| Icons | **`lucide-react`** | Only icon set. Stroke 1.75. Sizes: 16 inline/buttons, 20 sidebar/topbar, 24 empty states |
| Animation | **`motion`** | Popovers, tab underline, list fades (section 10) |
| Class utilities | **`cn`** package, re-exported from `lib/utils` | Does the clsx + tailwind-merge job |
| Variants | `class-variance-authority` | Typed component variants |
| Charts | **`recharts`** | Styled to tokens |
| Data fetching | `@tanstack/react-query` | All server state |
| Font | `next/font` → **Inter** | |

No `@tanstack/react-table`, no Phosphor, no clsx/tailwind-merge (decided 2026-10-16).

---

## 8. Design Tokens (`src/app/globals.css`)

Tokens are named by role, not by look. Tailwind v4 CSS-first.

```css
@import "tailwindcss";

@theme {
  --font-sans: var(--font-inter), ui-sans-serif, system-ui, sans-serif;

  /* Surfaces */
  --color-page: #f7f8f9;
  --color-surface: #ffffff;
  --color-surface-hover: #f1f2f4;
  --color-surface-pressed: #dcdfe4;
  --color-border: #dcdfe4;
  --color-border-strong: #b3b9c4;

  /* Text */
  --color-text: #172b4d;
  --color-text-subtle: #44546f;
  --color-text-subtlest: #626f86;
  --color-text-disabled: #8993a4;
  --color-text-inverse: #ffffff;

  /* Primary */
  --color-primary: #0c66e4;
  --color-primary-hover: #0055cc;
  --color-primary-pressed: #09326c;
  --color-primary-subtle: #e9f2ff;
  --color-primary-subtle-text: #0055cc;
  --color-focus: #388bff;

  /* Status: bold */
  --color-success: #1f845a;
  --color-warning: #f5cd47;
  --color-danger: #c9372c;
  --color-info: #0c66e4;
  --color-discovery: #6e5dc6;

  /* Status: subtle */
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

  /* Booth map only */
  --color-booth-map-good: #dcfce7;
  --color-booth-map-good-text: #166534;
  --color-booth-map-good-hover: color-mix(in srgb, var(--color-booth-map-good) 92%, var(--color-booth-map-good-text));
  --color-booth-map-attention: #fef3c7;
  --color-booth-map-attention-text: #92400e;
  --color-booth-map-attention-hover: color-mix(in srgb, var(--color-booth-map-attention) 92%, var(--color-booth-map-attention-text));
  --color-booth-map-critical: #fee2e2;
  --color-booth-map-critical-text: #991b1b;
  --color-booth-map-critical-hover: color-mix(in srgb, var(--color-booth-map-critical) 92%, var(--color-booth-map-critical-text));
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
  --color-track: #ebecf0;

  /* Radius (section 4). No shadow tokens exist on purpose. */
  --radius-sm: 4px;
  --radius-control: 8px;
  --radius-booth-tile: 10px;
  --radius-card: 12px;
  --radius-pill: 9999px;
}

body {
  background: var(--color-page);
  color: var(--color-text);
  font-size: 14px;
  font-family: var(--font-sans);
}
```

---

## 9. Component Catalog & Folder Structure

### Golden rule: reuse before you build

1. Check `src/components/ui/` for a primitive that already does it.
2. Check `src/components/shared/` for a composed pattern.
3. Check `src/features/<feature>/components/` for a feature piece.
4. **Extend** (new `variant` or prop) instead of duplicating.
5. Only if none fit, create a new component in the lowest layer where it makes sense.

Never hard-code a color, radius or font size in a component. Never use a shadow.

### Primitives: `src/components/ui/`

| Component | Description | Variants / props |
|---|---|---|
| `Button` | 40px, 8px radius, weight 500. Variant names are shadcn's | `variant: default (primary blue) \| outline \| secondary \| ghost \| destructive \| link`, `size: xs \| sm \| default \| lg \| icon*` |
| `IconButton` | Rounded-square icon button | `variant: ghost \| outline`, `size`, `label` (required) |
| `Card` / `CardHeader` | White, 1px border, 12px radius, no shadow | `padding: md \| sm \| none`, `interactive` |
| `StatusBadge` | Pill badge, subtle tone by default | `tone: success \| warning \| danger \| info \| discovery \| neutral`, `appearance: subtle \| bold` |
| `PageTabs` | Underline tabs for sections and list filters (shadcn owns the name `Tabs`) | `items` (optional `count`), `value`, `onChange`, `label` |
| `ChoiceGroup` | Pick-one choice in a form | `items`, `value`, `onChange`, `label`, `wrap` |
| `Avatar` / `AvatarGroup` | Round, initials, `+N` | `size` |
| `Input` / `SearchInput` | 40px, ring focus | `leftIcon`, `invalid` |
| `Select` / `DropdownMenu` | Bordered popover list with hover bg and checkmarks | `options`, `multi` |
| `ProgressBar` | 8px, pill, `track` bg | `value`, `tone` |
| `Checkbox` / `Radio` / `Toggle` | Blue when checked | — |
| `Tooltip` | `text` bg, white 12px text | `content`, `side` |
| `Modal` / `Drawer` | 12px radius, border, dimmed backdrop, no shadow | `size` |
| `Skeleton` | Same radius as target | — |

### Shared patterns: `src/components/shared/`

`ListRow` (leading visual, title, meta, badge, trailing action) · `Gadget` (Card + header + body + footer link; every dashboard widget) · `StatLegend` · `EmptyState` (icon + title + description + CTA) · `PriorityIcon` · `PageHeader` pieces. Data never lives here; pass via props.

### Layout: `src/components/layout/`

`AppShell`, `Topbar`, `Sidebar` (+ `SidebarItem`, `SidebarGroup`), `Breadcrumbs`, `PageHeader`, `DashboardGrid`, `FieldShell`, `FieldTopbar`.

### Charts: `src/components/charts/`

`DonutChart`, `LineAreaChart`, `BarChart` / `HorizontalBarList`. Rules in section 5.

### Feature components: `src/features/<feature>/components/`

Only **compose** primitives and shared patterns. Layout styling only.

### Folder structure

```
src/
├─ app/ (layout.tsx, globals.css, (app)/layout.tsx → AppShell, pages compose features)
├─ components/ { ui/, shared/, layout/, charts/ }
├─ features/<feature>/ { components/, data/, types.ts }
├─ config/ { nav.ts, fieldNav.ts, status.ts }
├─ lib/ { utils.ts, motion.ts }
└─ hooks/
```

Rules: one component per file, PascalCase filename, named export, `Props` type at the top. No barrel files (`index.ts` re-exports): import from the file that defines the symbol. Navigation, tabs, filters and status → tone maps are config-driven, never hard-coded in JSX.

---

## 10. Motion

- Durations 120–200ms, `easeOut`. Nothing bounces.
- **Allowed:** popover fade+scale, modal fade, tab underline slide, sidebar collapse, skeleton shimmer.
- **Avoid:** card lifts, hover scaling, staggered entrances on every page load. Hover feedback = background or border color only.
- Charts draw in once on mount, 500ms max.
- Wrap root in `<MotionConfig reducedMotion="user">`.

```ts
// lib/motion.ts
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

---

## 11. Interaction States & Accessibility

Every interactive component defines: default, hover, focus-visible, pressed, disabled, loading, invalid (inputs).

- Focus ring (buttons, items): `outline-2 outline-offset-2 outline-focus`. Inputs: `border-primary ring-2 ring-primary/20`.
- Disabled: `opacity-50`, no pointer events.
- Loading: `Skeleton` matching final shape; buttons show `Loader2` spinner and keep the same width.
- Icon-only buttons need `aria-label`.
- Text contrast ≥ 4.5:1. Never use `text-subtlest` for essential text on colored fills.
- Status is never color-only; badges always carry text.
- Tabs use `role="tablist"` / `role="tab"`; menus follow the ARIA menu pattern (Base UI under our shadcn wrappers).
- Charts get an `aria-label` summary or sr-only table.
- Touch targets ≥ 40px on phones (44px for primary field actions).

---

## 12. Tailwind Reference (copy-paste, do not invent alternatives)

```tsx
// Primary button
<button className="h-10 rounded-lg bg-primary px-5 text-sm font-medium text-text-inverse transition-colors hover:bg-primary-hover active:bg-primary-pressed focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus">

// Secondary (outlined) button
<button className="h-10 rounded-lg border border-border bg-surface px-5 text-sm font-medium text-text transition-colors hover:bg-surface-hover active:bg-surface-pressed">

// Card
<div className="rounded-xl border border-border bg-surface p-6">

// Interactive card
<div className="rounded-xl border border-border bg-surface p-6 transition-colors hover:border-border-strong cursor-pointer">

// Input
<input className="h-10 w-full rounded-lg border border-border bg-surface px-3 text-sm placeholder:text-text-subtlest focus:border-primary focus:outline-none focus:ring-2 focus:ring-primary/20">

// Status badge (subtle)
<span className="inline-flex items-center rounded-full bg-success-subtle px-2.5 py-0.5 text-xs font-medium text-success-subtle-text">

// Filter pill
<span className="inline-flex items-center gap-1.5 rounded-full border border-border bg-page px-3.5 py-1.5 text-sm font-medium text-text">

// Sidebar item (selected)
<a className="flex h-10 items-center gap-3 rounded-lg bg-primary-subtle px-3 text-sm font-semibold text-primary-subtle-text">

// Modal
<DialogContent className="rounded-xl border border-border bg-surface">
```

### Status → tone map (`config/status.ts`, reused everywhere)

```ts
export const statusTone = {
  "To Do": "neutral",
  "In Progress": "info",
  "In Review": "discovery",
  Done: "success",
  Blocked: "danger",
  Overdue: "danger",
  Draft: "neutral",
} as const;
```

### Button (reference implementation)

```tsx
import { cva, type VariantProps } from "class-variance-authority";
import { cn } from "@/lib/utils";

const button = cva(
  "inline-flex items-center justify-center gap-1.5 rounded-lg font-medium whitespace-nowrap transition-colors " +
    "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus disabled:pointer-events-none disabled:opacity-50",
  {
    variants: {
      variant: {
        default: "bg-primary text-text-inverse hover:bg-primary-hover active:bg-primary-pressed",
        outline: "border border-border bg-surface text-text hover:bg-surface-hover active:bg-surface-pressed",
        secondary: "border border-border bg-surface text-text hover:bg-surface-hover active:bg-surface-pressed",
        ghost: "bg-transparent text-text-subtle hover:bg-surface-hover",
        destructive: "bg-danger text-text-inverse hover:opacity-90",
        link: "bg-transparent px-0 text-primary hover:underline",
      },
      size: {
        xs: "h-6 px-2 text-xs",
        sm: "h-8 px-3 text-xs",
        default: "h-10 px-5 text-sm",
        lg: "h-12 px-6 text-base",
        icon: "size-10",
      },
    },
    defaultVariants: { variant: "default", size: "default" },
  }
);
```

---

## 13. Do's and Don'ts

### Do

- Use semantic tokens and `cn()` for every class list
- Use blue (`primary`) with white text for the single main action
- Use outlined secondary buttons next to it
- Use 1px `border` for depth; step `page` → `surface` for layering
- Use `rounded-lg` for controls, `rounded-xl` for cards and modals, `rounded-full` for badges
- Use Inter 600–700 for headings with tight letter-spacing
- Put `tabular-nums` on numbers
- Add a variant to an existing primitive before creating a new one
- Show badges, avatars and meta in lists; data density is a feature

### Don't

- Don't use any shadow, glow or gradient (the hero grid pattern is the only decoration)
- Don't hard-code hex values or magic radii like `rounded-[22px]`
- Don't use `rounded-full` on inputs, cards or buttons
- Don't use circular icon buttons (avatars and dots are the only circles)
- Don't use font weight 800+ or line-height below 1.1
- Don't use black for primary buttons
- Don't use dark mode
- Don't fill secondary buttons
- Don't mix icon libraries on one screen
- Don't put data fetching or mock data in `ui/` or `shared/`
- Don't duplicate a component because spacing differs slightly; add a prop
- Don't add color-only status; always include text

---

## 14. Rules for AI Agents

1. ALWAYS read this file before writing or changing any UI.
2. ALWAYS check `ui/`, `shared/` and feature folders for an existing component first.
3. ALWAYS use semantic tokens; NEVER hard-code hex, radius or font size.
4. NEVER use shadows. Borders only.
5. NEVER use dark mode.
6. NEVER use `rounded-full` on inputs, cards or buttons.
7. NEVER use font weight above 700.
8. ALWAYS use `default` (blue) for the primary action and `outline` for secondary.
9. ALWAYS use subtle borders (`border-border`) for cards, inputs and lists.
10. ALWAYS use Inter. No other fonts.
11. ALWAYS use `lucide-react` icons only.
12. ALWAYS handle all states (hover, focus-visible, pressed, disabled, loading, invalid).
13. If the design needs something this file does not define, STOP and propose an addition to this file; do not invent a one-off.

### Agent prompt guide

**Quick reference**
- Primary button: blue `#0c66e4`, white text, hover `#0055cc`
- Secondary button: white, 1px `#dcdfe4` border
- Page bg `#f7f8f9`, card bg `#ffffff`, border `#dcdfe4`
- Text `#172b4d`, secondary `#44546f`, meta `#626f86`
- Radius: 8 controls, 12 cards, full pills. No shadows.

**Example prompts**
- "Hero: white bg with subtle 64px grid pattern. Headline 56px Inter 700, tight tracking, `text-text`. Blue primary button (`rounded-lg`) and outlined secondary."
- "Card: `rounded-xl`, `border border-border`, white, `p-6`. Title 16px/600, body 14px `text-text-subtle`, status as a pill badge."
- "Task row: 48px, `px-4`, `border-b border-border`, hover `surface-hover`. Title, booth meta in caption style, status pill, trailing icon button."

**Iteration guide**
1. Inter 600–700 headings, tight tracking
2. Blue primary, outlined secondary
3. Flat and bordered, no shadows
4. 8 / 12 / full radius scale
5. Grid pattern on hero areas only
6. Light mode only

---

## 15. Change Protocol (how this file stays the single source of truth)

To change the design, always go in this order:

1. **Decide** the change in this file first (edit the section and add a line to the changelog below).
2. **Tokens** — update `globals.css` if it is a color, radius or font change.
3. **Primitives** — update the matching component in `ui/` or `shared/`.
4. **Pages** — pages should need no edits if they only compose components. If they do, that is a sign a one-off crept in; move it into a component.
5. **Checklist** — run the checklist below on any new or changed component.

### New component checklist

- [ ] Searched `ui/`, `shared/` and feature folders for an existing match
- [ ] Uses only semantic tokens (color, radius, font size); no shadow
- [ ] Variants via `cva`, classes merged via `cn`
- [ ] Icons from `lucide-react` at 16 / 20 / 24
- [ ] All states handled (hover, focus-visible, pressed, disabled, loading, invalid)
- [ ] Accessible name and role
- [ ] Works at `< md`, `md` and `xl`
- [ ] Imported directly from its defining file, never a barrel

### Migration notes (old BoothOps design → this version)

| Old | New |
|---|---|
| Card radius 8px | `rounded-xl` (12px) |
| Button/input radius 4px | `rounded-lg` (8px) |
| Control height 32px | 40px default (32px = `sm`) |
| Card padding `p-4` | `p-6` (`p-4` compact) |
| `Lozenge` (3px radius, bold uppercase) | `StatusBadge` pill, 12px weight 500, subtle tone |
| `shadow-raised`, `shadow-overlay` | Removed; border + backdrop only |
| Input focus 2px border | `border-primary ring-2 ring-primary/20` |
| Heading `font-semibold` page titles | `font-bold`, tight tracking |
| Sidebar item `h-8` | `h-10` |
| List rows 40px | 48px (40px compact) |
| `DataTable` (TanStack) | Row lists in a `Card` with a shared column template |
| Jira template gadgets (Income/Expense, Invoices, Meetings) | Removed; build BoothOps gadgets from `Gadget` + shared patterns |

### Changelog

- 2026-10-20: Merged Hiretivo-style shape, depth, typography and rules into the original palette. Colors unchanged.
- 2026-11-04: Added a map-only Critical fill with 4.59:1 white-text contrast.
- 2026-11-05: Defined the lighter Operations board surface and limited its shadows to card hover and drag preview.
- 2026-11-06: Replaced solid Booth map status fills with map-only pastel backgrounds and text tokens; added a 10px Booth tile radius and compact legend swatches.
