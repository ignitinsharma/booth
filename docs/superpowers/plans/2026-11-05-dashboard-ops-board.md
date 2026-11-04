# Operations board — implementation plan

Branch: `feat/dashboard-ops-board`, based on `origin/main` at `1ecd03b`. The fetched base contains both Booth map and the `on_hold` task state; no unmerged feature-branch work is needed.

## Outcome

Dashboard order: Overview, Daily summary when enabled, Booth map, Operations board. Remove the five duplicate gadgets below the map from the frontend only. The board has four lazy tabs and fetches only the active tab's columns. Reuse the current scope, action endpoints, design tokens, UI primitives, and infinite-scroll observer. No new library or zone model.

## Chunks

- [x] 1. Verify base, create branch, and write this plan.
- [x] 2. Add board response models, pagination utilities, tasks endpoint, and focused tests.
- [x] 3. Add issues, announcements, and people endpoints and tests. Inspected indexes and added the approved single migration.
- [ ] 4. Add scoped task nudge through direct messaging, one per task per hour, and tests; stop if schema or more than roughly 40 lines of wiring are needed.
- [ ] 5. Add shared board components and query hook, lazy shell, dashboard placement and removal, and matching skeleton.
- [ ] 6. Add Tasks config, optimistic Done, and Nudge actions.
- [ ] 7. Add Issues config, Acknowledge, and lazy note-required Resolve dialog.
- [ ] 8. Add Announcements list and People table configs.
- [ ] 9. Polish responsive scroll, stable loading, empty/error/retry states, and keyboard and screen-reader behavior.
- [ ] 10. Run full pytest, ESLint, TypeScript, Next build, and browser network and manual QA; document results.

## Interfaces and decisions

- Task and issue columns use scoped keyset pages, default 15 and max 30 items. Responses are `{items, next_cursor, counts?}` with counts on the first page only. Sort keys include IDs for stable pagination.
- Announcements use an ID cursor and publication-time `AnnouncementRead` receipts for `read_pct`, including staff in the denominator. Zero recipients means 0%.
- People use pages of 20, attention-first sorting, seven campaign-local update dates, and `silent_days` as whole local calendar days since the latest update; `silent` begins at two days. Never-updated workers have `silent_days: null` and sort first as needing attention.
- Task area text is booth `village`. Task cards keep `on_hold` visible. Issues have no owner or assignee. Resolve requires the existing note field. No reports-right metric.
- Reuse the existing task modal, create-task flow, issue actions, direct messages, Gadget, PageTabs, ProgressBar, Skeleton, EmptyState, Dialog, and `useInfiniteScroll`.

## Verification

After each chunk, run its relevant pytest checks plus frontend ESLint and `tsc --noEmit`, report five concise status lines, and commit the completed checkbox. Finish with full pytest, Next build, and browser Network verification of lazy tabs and page-size-15 scrolling.
