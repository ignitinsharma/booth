# Task detail as a modal

## Goal

Opening a task no longer leaves the list: it opens in a large modal over the current
screen, for field workers and staff alike. Refreshing or sharing the URL still shows
the full page. One shared dialog provides the sizing for every modal in the app.

## Decision

Use Next.js intercepting routes (`@modal/(.)tasks/[id]`), the pattern the app already
uses for `/user/report`, `/user/daily`, `/user/password` and `/tasks/new`.

- Client-side link → modal over the current page.
- Direct visit / refresh / shared link → the existing full page.
- No data or API changes.

## Behaviour

- **Field** (`/user/tasks/<id>`): the task screen body renders inside a `size="xl"`
  dialog. The page-only "My tasks" back link is passed in by the page, not the modal.
- **Staff** (`/tasks/<id>`): same, with breadcrumbs page-only. The page header (title,
  lozenges, extend/complete actions), details, reassign, history and add-note all live
  in the modal.
- **Something is blocking me**: the link to `/user/report` targets the same `@modal`
  slot, so the task modal is replaced by the report modal.
- **Mark complete**: unchanged — it returns to `/user/tasks`, which also closes the modal.
- Closing a modal calls `router.back()`.

## Shared dialog sizing

`components/ui/dialog.tsx` gains `size: sm | md | lg | xl | 2xl`; `md` keeps today's
width. Existing dialogs use the prop instead of ad-hoc `sm:max-w-*` classes.

## Tasks page fixes

- Completed tasks are visible by default; the "Completed (n)" toggle collapses them
  for the tab (`boothops:tasks-hidden:<booth>`). Label unchanged.
- Task rows put the due time and the chevron on one right-aligned line so they can
  never drift apart.

## Out of scope

Backend, deep-link behaviour changes, moving the task pages, new dependencies.
