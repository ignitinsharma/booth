# AGENTS.md

Source of truth for agents working in this repo. Read both documents below
before doing anything; they override your defaults.

- `CLAUDE.md` — project overview, architecture, conventions and the mandatory rules.
- `DESIGN.md` — UI system (tokens, components, layout). Every UI change follows it.

@CLAUDE.md
@DESIGN.md

> opencode and some tools do not expand the `@` references above. If yours does
> not, use your file-read tool to load `CLAUDE.md` and `DESIGN.md` immediately,
> before your first edit. They are mandatory, not optional.

## The four mandatory rules (full detail in `CLAUDE.md`)

1. Plan before building; wait for explicit approval.
2. No new libraries without admin approval.
3. Ponytail is always on — reuse existing code, stdlib and platform features first.
4. All UI follows `DESIGN.md` — shadcn/ui + Tailwind tokens only, no hard-coded values.
