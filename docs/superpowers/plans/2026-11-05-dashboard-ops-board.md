# Operations board — implementation plan

Branch: `feat/dashboard-ops-board`, based on `origin/main` at `1ecd03b`. The fetched base contains both Booth map and the `on_hold` task state; no unmerged feature-branch work is needed.

## Outcome

Dashboard order: Overview, Daily summary when enabled, Booth map, Operations board. Remove the five duplicate gadgets below the map from the frontend only. The board has four lazy tabs and fetches only the active tab's columns. Reuse the current scope, action endpoints, design tokens, UI primitives, and infinite-scroll observer. No new library or zone model.

## Chunks

- [x] 1. Verify base, create branch, and write this plan.
- [x] 2. Add board response models, pagination utilities, tasks endpoint, and focused tests.
- [x] 3. Add issues, announcements, and people endpoints and tests. Inspected indexes and added the approved single migration.
- [x] 4. Add scoped task nudge through direct messaging, one per task per hour, and tests; no schema change was needed.
- [x] 5. Add shared board components and query hook, lazy shell, dashboard placement and removal, and matching skeleton.
- [x] 6. Add Tasks config, optimistic Done, and Nudge actions.
- [x] 7. Add Issues config, Acknowledge, and lazy note-required Resolve dialog.
- [x] 8. Add Announcements list and People table configs.
- [x] 9. Polish responsive scroll, stable loading, empty/error/retry states, and keyboard and screen-reader behavior.
- [x] 10. Run full pytest, ESLint, TypeScript, Next build, and browser network and manual QA; document results.

## Interfaces and decisions

- Task and issue columns use scoped keyset pages, default 15 and max 30 items. Responses are `{items, next_cursor, counts?}` with counts on the first page only. Sort keys include IDs for stable pagination.
- Announcements use an ID cursor and publication-time `AnnouncementRead` receipts for `read_pct`, including staff in the denominator. Zero recipients means 0%.
- People use pages of 20, attention-first sorting, seven campaign-local update dates, and `silent_days` as whole local calendar days since the latest update; `silent` begins at two days. Never-updated workers have `silent_days: null` and sort first as needing attention.
- Task area text is booth `village`. Task cards keep `on_hold` visible. Issues have no owner or assignee. Resolve requires the existing note field. No reports-right metric.
- Reuse the existing task modal, create-task flow, issue actions, direct messages, Gadget, PageTabs, ProgressBar, Skeleton, EmptyState, Dialog, and `useInfiniteScroll`.

## Verification

After each chunk, run its relevant pytest checks plus frontend ESLint and `tsc --noEmit`, report five concise status lines, and commit the completed checkbox. Finish with full pytest, Next build, and browser Network verification of lazy tabs and page-size-15 scrolling.

Final checks: 276 pytest tests passed; ESLint, `tsc --noEmit`, and the normal Turbopack `npm run build` passed. Headless Chrome Network tracing against a temporary seeded SQLite backend showed three Tasks column requests on first load, no other board requests until tab selection, and one scoped request for each newly selected list or column. With 27 temporary To do tasks, the first page rendered 15 cards and scrolling fetched the next cursor page to render 27. The local webpack QA build omitted Tailwind utility CSS, so the Chrome scroll check applied the specified 520px container height through DevTools; the normal Turbopack production build had passed before that fallback build.

## Follow-up: Jira board and drag and drop (approved)

- [x] 11. Add segmented PageTabs variant, board header toolbar, token-based Kanban/card/list styling, and matching skeletons; update DESIGN.md.
- [x] 12. Add only @dnd-kit/core, shared config-driven cross-column drag, optimistic moves, on-hold completion, optional issue reopen target, and tests.
- [x] 13. Stabilize the drag render path and verify cache, scroll, and request guardrails.
- [x] 14. Run full pytest, ESLint, TypeScript, normal Turbopack build, and browser visual/network/drag checks; report results and the environment-limited build failure below.

Task drops: Overdue or To do → Done; Done → To do or Overdue (actual destination follows due_at); on-hold → Done. Overdue ↔ To do is blocked with an extend-due-date message. Issue drops: New → Acknowledged; New or Acknowledged → Resolved after a note; Resolved → New via `POST /issues/{id}/reopen?target=new`. Acknowledged → New is blocked. Existing reopen callers default to Acknowledged. No within-column reordering.

Use one shared move path to update infinite-query pages and counts, roll back on failure, and mark only affected columns stale without eagerly refetching every loaded page. Resolve cancellation leaves caches unchanged. Add `due_at` to the slim task item for correct reopen placement. The drag library stays behind the lazy Tasks and Issues imports; measure its actual browser chunk size in chunk 14. No other direct dependency or schema change.

## Follow-up verification

Full pytest: 278 passed. ESLint and `tsc --noEmit` passed. The normal `next build` was attempted in the sandbox and again with command escalation; both failed before compilation because Turbopack's PostCSS helper could not bind a local port (`Operation not permitted`). A prior normal Turbopack build passed before this follow-up, but the current follow-up has no successful production build. No webpack fallback was used for visual QA.

Normal Turbopack `next dev` plus headless Chrome at 1440, 1024, and 390px showed 520px column scroll bodies, equal 570px column panels, no document overflow on mobile, and all four segmented tabs visible at 390px after a small responsive tab adjustment. Chrome Network showed only three Tasks column requests on initial board load; People, Issues, and Announcements requests appeared only when selected. Scrolling Overdue fetched one next-cursor page, increasing rendered cards from 15 to 21. A mouse drag from Overdue to Done called `POST /tasks/26/status` and changed counts 21/22 to 20/23; the demo task was restored to pending afterward. Keyboard drag to To do triggered the blocked-drop message and made no status request. Touch drag, failed-API rollback, and Resolve cancellation still require hands-on QA. The package's ESM file is 104,325 bytes / 22,343 bytes gzip; a production chunk measurement was unavailable because of the build failure.

## Follow-up: Jira visual density (approved Chunk 19)

- [x] 19. Restyle only the shared Operations board shell, columns, cards, tabs, skeletons, announcement rows, and People table to the supplied Jira reference; document the narrow card/tab shadow exception; preserve queries, actions, DnD rules, and all other dashboard sections. Commit once, then run ESLint and `tsc --noEmit`.

The reference has four columns while Tasks and Issues retain their existing three-column models. Reuse `page` for the sunken surface and `surface-hover` for hover, replace the unused raised shadow token with `--shadow-card`, and retain `--shadow-overlay` for the lifted drag card. The task card uses its existing relative due label. A permitted task creator sees a dashed plus slot that opens the existing New task modal; other columns show a quiet drop slot only during a drag. Keep the invisible, keyboard-focusable drag activator at the card edge with the same sensors and drop logic. Per-tab config edits are visual markup only. User performs manual QA; do not start a browser/server or take screenshots. After the one commit, run only ESLint and TypeScript and report five status lines.

## Follow-up: real-input drag and status board (approved Chunks 20–23)

- [x] 20. Reproduce drag with real Chrome pointer input before other changes; instrument and check hydration, native drag, listeners, droppables, collision, permissions, sensors, overlay and cache. Fix the shared cause, remove logs, verify mouse, keyboard and emulated touch on Tasks and Issues, and try a second browser engine if installed.
- [x] 21. Make Tasks a four-column status board (To do, In progress, On hold, Done), extend the scoped API and pagination, allow all 12 service transitions with correct events and completion timestamps, and keep Issues behavior. Verify full pytest.
- [x] 22. Apply the lighter shared board visual pass, including white hover cards, icon actions, touch menu, single empty state, compact header, and focus-visible rings. Update DESIGN.md and tokens first.
- [x] 23. Restyle People and Announcements with matching skeleton heights, then complete full lint, types, pytest, normal Turbopack build and real-browser screenshots at 1440, 1024 and 390px.

Each chunk gets relevant tests, ESLint, `tsc --noEmit`, one commit with explicit path staging, and a five-line status. `.agents/` and `skills-lock.json` are never staged. All four task columns use the existing shared Kanban components. The task status service previously rejected To do→On hold, Done→On hold and On hold→To do; the follow-up approval explicitly authorizes these transitions.

Chunk 20 evidence: on a card-center mouse press, pointerdown and pointermove logged but onDragStart never fired because listeners were attached only to a 24px edge handle. After moving listeners to the whole card, a stepped Playwright mouse drag sent `POST /tasks/26/status` and changed Overdue/Done counts 21/22 to 20/23; the task was restored. Keyboard logs showed `over done` followed by `onDragEnd over todo`, so the hook retains the last announced keyboard destination. Chrome mouse, keyboard and emulated touch gestures then sent task and issue status requests. No Firefox or WebKit Playwright browser binary is installed; temporary debug logs were removed.

Chunk 21 evidence: the API now classifies by the four task statuses, orders active columns by due date with nulls last, and emits `is_overdue` only for late pending/progress items. The service records a completion event and timestamp on Done, clears the timestamp on exit, and records hold/resume events. The field app retains its own hold/complete guard. Full pytest: 279 passed; ESLint and TypeScript passed.

Chunk 22 evidence: Chrome computed styles show white card background both at rest and hover, with border `rgb(220,223,228)` becoming `rgb(179,185,196)` and a 0.06-alpha shadow only on hover. Clicking People gives `:focus-visible=false` and no outline; keyboard focus gives a one-pixel focus-token outline after the transition settles. The shared BoardCard owns top-right icon actions and the touch menu; no card footer height is reserved for actions.

Chunk 23 evidence: People renders a white, borderless 44px-row table with a sticky header, dated 10px check-in tooltips and small status pills. The API includes campaign-local check-in dates; the UI tolerates an older API response during a rolling update. Announcements reuse the white shared card, hairline border and 4px progress track. Dynamic skeletons match each tab's shape. Full pytest: 279 passed; ESLint, `tsc --noEmit`, and normal Turbopack `next build` passed. Production Chrome at 1440, 1024 and 390px had no page errors, hydration warnings or document overflow; People had no focus-visible ring after mouse selection. Initial load requested only the four Task board columns. Real stepped Chrome mouse drags sent exactly one status request for each of the 12 Task transitions; Issues New→Acknowledged, Acknowledged→Resolved, Resolved→New and New→Resolved each sent the expected request (the latter checked in isolation after a rapid chained run did not issue it). A task card click opened its modal; To do infinite scroll loaded the next cursor page from 15 to 30 cards. Nine responsive screenshots were captured in `/private/tmp/board23-{1440,1024,390}-{tasks,people,announcements}.png`. Firefox/WebKit Playwright binaries were unavailable, so the second-engine check remains open. A transient hydration warning occurred during dev hot reload but did not reproduce in the production build.
