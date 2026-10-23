# Store-driven modals: Create task pilot

## Pattern

`frontend/src/lib/modal-store.ts` holds the typed active modal, its props, opening ID, and original focus target. One `ModalHost` is mounted inside the root Providers. It renders nothing during server rendering, observes the existing `/me` cache without fetching or redirecting on public pages, then owns the Base UI Dialog chrome. The registry loads the form on demand; triggers preload the component and its React Query options on hover, focus, or touch. The host also preloads the component while idle. Cold openings show the dialog frame immediately and load only missing content within it.

Open, close, and replace change store state without router navigation. Pathname changes close the active modal, while search-only changes leave it open. A late submit can close only the same opening ID. Logout clears the store. Keep form state in feature hooks and use shared query keys for intent prefetch and dialog data.

The Create task form receives optional booth, person, and issue IDs as typed props. The API remains the authority for available booths, assignees, and issue prefill. A five-minute options freshness window avoids opening refetches after warming. On submit, invalidate only data affected by task creation: tasks, related booth/person/issue views, dashboard, counts, and options. The API still checks permissions and scope.

## Pilot behavior change

Previously, successful Create task pushed `/tasks/{id}` after invalidating related queries. The pilot instead closes the dialog on the current page and invalidates affected queries. A failed submit leaves the entered text in place and shows the API error inline, with explicit guidance for stale booth or assignee selections.

`/tasks/new` redirects to `/tasks` for existing bookmarks. The Create menu's `/assign` entry remains a route because assigning people is an existing full-page workflow rather than a route-mounted dialog.

## Tickets after the pilot

1. Convert New announcement.
2. Convert New message, preserving its nested audience confirmation.
3. Convert Import, preserving results and generated credentials after success.
4. Convert the shared password dialog in staff and field areas.
5. Isolate Daily Update's session-booth backend/data-flow change, then convert its dialog.
6. Convert Report issue, preserving early photo/voice upload and offline queue behavior.
7. Convert staff task detail with a `?task=ID` deep link and the existing API access check.
8. Convert field task detail and task-to-report replacement.
9. Remove route-dialog infrastructure, update the add-a-modal guide, and track dirty-form discard confirmation separately.

Task-detail deep-link readers belong inside Suspense. Closing removes only `task` via `replaceState`. No task-detail URL change is part of the Create task pilot. The four existing workflow exceptions are early uploads, offline queuing, visible Import results/credentials, and visible Report success state.

## Batch execution status

Batch 1 order: Pilot → A New announcement → B New message → C Import → H Messages empty state. Batch 2: D Password → E Report → F1 Daily session-booth data flow → F2 Daily dialog. Batch 3: G1 staff task detail → G2 field task detail → final route sweep and route-close cleanup. Stop after each batch for review. Each ticket gets its own commit; record the commit IDs and next ticket here as work completes. The browser measurement script is `/private/tmp/booth-create-task-pilot.mjs`, extended by modal parameters rather than copied per ticket. A combined cold/warm table follows Batch 3.

Announcement publish and message send previously navigated to their list or thread. Their converted dialogs close on the current page after success and invalidate affected queries; the message conversion does not navigate to the new thread.

Batch 1 complete: Pilot Create task (`26d873f`), including the root Providers host and production login/logout/public-page regression check; A New announcement (`02ee230`), production cold/warm open, publish, and old-URL redirect checked; B New message (`74ef351`), production cold/warm open, send, and old-URL redirect checked; C Import (`b081078`), production cold/warm open, upload result retention, and old-URL redirect checked, with a Cancel corrective commit (`8cbaea2`) verified to close without navigation; H Messages empty-state centering (`5e3fd04`). H changes only the empty left panel; Tasks, Issues, Announcements, Booths, and People use page-level `EmptyState` rather than the same split-panel layout.

Batch 2 D Password complete (`738da7d`): staff and field entry points share the root host, with no route request or API request on open. Production browser checks measured staff cold/warm frame 20.6/9 ms and field cold/warm 20.8/8.9 ms; submit closed on the same URL and both old URLs returned 307 redirects. Next: E Report, then F1 and F2 Daily Update.

Batch 2 E Report complete (`aee0905`): Home and task triggers use typed store props and the same root host. Production browser checks measured cold/warm frame 31.9/17.3 ms on Home; warm open made zero requests, success stayed inside the dialog, and the old URL returned a 307 redirect. The report POST remains `/api/v1/m/issues`, with early uploads and offline queuing retained. Next: F1 Daily session-booth data flow, then F2 Daily dialog.

Batch 2 F1 Daily booth data flow complete (`c7f8281`): an explicit `GET /api/v1/m/daily?booth=` checks that the booth belongs to the field worker and returns its form data without changing the shell session booth. A backend smoke check confirmed selecting booth 2 leaves session booth 1 in place and invalid selections fall back to booth 1. Next: F2 Daily dialog.

Batch 2 F2 Daily dialog complete (`fc5110a`): the Home trigger uses the typed store and shared host, with a five-minute form-data cache and a redirect from `/user/daily` to `/user`. Production browser checks measured cold/warm frame 19.4/15.6 ms; warm open made zero requests, no modal route was requested, selecting booth 2 then cancelling made zero Home refetches, and one submit POST closed on `/user`. The cold capture saw one Daily options request plus two background badge/message requests unrelated to opening the dialog. Next: stop for Batch 2 review. After review, the separate approved UI tickets precede Batch 3 task-detail dialogs.

Batch 3 G1 staff task detail complete (`b32616c`): task rows, dashboard, issue, booth, person and search triggers open the shared host without URL changes. The old `/tasks/:id` URL redirects to `/tasks?task=:id`; the reader lives inside Suspense and fetches through the same scoped `/api/v1/tasks/:id` endpoint. Production browser checks measured cold/warm frame 29.7/12 ms from Tasks, with zero warm requests and no modal route request. A note POST refreshed the task while the dialog stayed open. Authorized ID 2 displayed; out-of-scope 999 and missing 1000 returned the unavailable state. Hard-load deep links, search-only changes, removal of only `task` on close, a search result from Issues, and pathname close passed. Next: G2 field task detail.

Batch 3 G2 field task detail complete (`143316f`): field Home and Tasks cards open the shared host without URL changes. The old `/user/tasks/:id` URL redirects to `/user/tasks?task=:id`; its Suspense reader fetches through the same scoped `/api/v1/m/tasks/:id` endpoint. Production browser checks measured cold/warm frame 22.9/7 ms from Tasks, with zero warm requests and no modal route request. Start and update POSTs refreshed the task in the open dialog; completion POST closed it on `/user`. Authorized ID 2 displayed; out-of-scope 999 and missing 1000 returned unavailable. Hard-load deep links, search-only changes, removal of only `task` on close, and pathname close passed. Next: final route sweep, route-close cleanup, docs and combined measurements.

The final sweep found no `*/new/page.tsx`, `@modal`, `(.)`/`(..)` intercepting folders, route-close consumers, or `router.push`/`router.replace`/`href` references to converted modal URLs in `frontend/src`. The two remaining `router.back()` calls serve the real `/assign` workflow and field message detail page. The cleanup ticket removes `RouteModalNavigation`, both layout wrappers, and the `/user/password` navigation alias, and adds the three-step modal guide to the README. Cleanup committed as `c2d17f6`. Batch 3 is complete and ready for review.

Production-build click-to-visible-frame measurements from the parameterized `/private/tmp/booth-create-task-pilot.mjs` script. API requests count requests observed during opening; background badge/message polling is excluded. Every recorded warm opening made zero API and modal-route requests. A final three-modal sequence on `/issues` opened Task, Announcement, and Message in 16.9, 28.6, and 25.3 ms respectively, all on the same URL with no browser errors. The field task-to-report action swapped dialog content in place. The baseline before conversion was roughly 8–10 seconds until usable in development and 90 requests in a 37-second session; these figures use different build modes and are not a direct speedup ratio.

| Modal | Cold frame | Cold API requests | Warm frame | Warm API requests | Modal route requests |
| --- | ---: | ---: | ---: | ---: | ---: |
| Create task | 16.4 ms | 1 options | 25.6 ms | 0 | 0 |
| New announcement | 23.1 ms | 1 booths | 19.7 ms | 0 | 0 |
| New message | 13.4 ms | 1 options | 33.7 ms | 0 | 0 |
| Import | 27.4 ms | 1 organisation | 7.6 ms | 0 | 0 |
| Password, staff | 18.3 ms | 0 | 8.7 ms | 0 | 0 |
| Password, field | 18.8 ms | 0 | 14.7 ms | 0 | 0 |
| Report | 28.4 ms | 1 options | 22.8 ms | 0 | 0 |
| Daily Update | 22.1 ms | 1 form-data | 5.5 ms | 0 | 0 |
| Task detail, staff | 29 ms | 1 detail | 14 ms | 0 | 0 |
| Task detail, field | 22.5 ms | 1 detail | 12.1 ms | 0 | 0 |

Verification limit: the normal Turbopack build is blocked by its CSS worker failing to bind a local port (EPERM), including outside the sandbox. The webpack production build, TypeScript, and lint pass, but webpack omits Tailwind layout utilities, so styled geometry for H could not be measured here. The final cleanup build was rerun with webpack and every modal above was remeasured. The existing browser harness required a short wait after navigating to `/user` so Chrome completed the document swap before evaluating the field Home page. Next.js 16.4.0 prints a known-security-vulnerability upgrade recommendation; no dependency upgrade was made under the approved scope. Dirty-form discard confirmation and the Next.js security upgrade are separate follow-up tickets. The separately approved announcement/report/booth UI and pagination work remains outside Batch 3.
