# Task detail modal — implementation plan (done)

**Goal:** task detail opens as a modal; consistent dialog sizes; tasks page fixes.
**Approach:** intercepting routes + shared dialog size prop.
**Stack:** Next.js App Router, Base UI Dialog, Tailwind tokens. No new dependencies.

## Global constraints
- DESIGN.md tokens only, no hard-coded colours or sizes.
- Reuse existing screens; no duplicated task UI.
- Keep deep links working (page routes stay).

## Tasks

1. **Dialog size prop** — `frontend/src/components/ui/dialog.tsx`
   `size?: "sm" | "md" | "lg" | "xl" | "2xl"`, default `md`. Swept
   ReportIssueDialog, DailyUpdateDialog (default), TaskFormDialog, NewMessageDialog,
   NewAnnouncementDialog, ImportDialog, ConstituenciesDialog, CreateUserDialog.
   Check: `tsc --noEmit`.

2. **Field task modal** — extract `FieldTaskContent.tsx` from `FieldTaskScreen.tsx`
   (`f`, optional `back`); add `TaskDialog.tsx`; add
   `app/(field)/user/@modal/(.)tasks/[id]/page.tsx`; export from `features/field`.
   Check: `tsc`, open a task from `/user/tasks` and confirm the list stays visible,
   and `/user/tasks/48` still renders as a page on refresh.

3. **Staff task modal** — extract `TaskDetailContent.tsx` from `TaskDetailScreen.tsx`
   (`d`, optional `back`); add `TaskDetailDialog.tsx`; add
   `app/(staff)/@modal/(.)tasks/[id]/page.tsx`; export from `features/tasks`.
   Check: open a task from `/tasks`; actions and history work in the modal.

4. **Row alignment** — `TaskCard.tsx`: due + chevron on one flex line on the right;
   `Task #` stays under the title.

5. **Completed default** — `FieldTasksScreen.tsx`: store the *hidden* flag so the
   section is open by default; toggle still works per tab.

## Verification
- `npx tsc --noEmit`, `npm run lint`, `npm run build` — all clean.
- Browser: task modal from both lists + home board; refresh keeps the page; a direct
  `/user/tasks/48` and `/tasks/48` load; "Something is blocking me" swaps to the report
  modal; completed section starts open; due time and chevron are on one line.
