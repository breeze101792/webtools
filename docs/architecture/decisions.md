# Decisions

Numbered, oldest first. Each records the context, the decision, the
consequence, and what was rejected.

## 1. Server-side folder, not a browser picker

Context: tools live on the same machine as the portal and are opened by one
person.
Decision: the portal reads absolute paths from disk and serves the files from
its own origin.
Consequence: relative assets and plain sub-resources work; the app needs an
allowlist to bound what a URL can reach.
Rejected: File System Access API (Chrome-only, no relative asset loading), upload
copies (duplicates files, breaks sibling assets).

## 2. One process, one port

Decision: every app is a blueprint under `/apps/<slug>` in the same Flask
process.
Consequence: adding an app is a registry entry, not a supervisor.
Rejected: a port per app. More moving parts, no benefit at this scale.

## 3. Signed session cookie, single account

Decision: Flask sessions with a file secret; one account created on first run.
Consequence: logout is client-side cookie deletion; there is no server-side
revocation list.
Rejected: database-backed sessions (a DB for one user), third-party auth.

## 4. Lexical allowed roots, resolved tool paths

Context: `~/projects` is a symlink to `/mnt/projects`, and realpath-based checks
rejected everything under it.
Decision: match the typed path against the allowed roots without resolving
symlinks; for tool serving, resolve the target and require it to stay inside the
selected folder.
Consequence: a symlink under home can reach outside home; a symlink inside a tool
folder cannot escape it. The former is the user's own link.
Rejected: resolving everything (breaks legitimate layouts), allowing everything
(no bound at all).

## 5. Sandbox without `allow-same-origin`

Decision: tools render in an iframe with `allow-scripts allow-forms allow-modals
allow-popups allow-downloads`.
Consequence: tools cannot read the portal session, `data/`, or use
`localStorage`, service workers, or `fetch()` to the portal. Tools must be
self-contained.
Rejected: same-origin sandbox (a tool could read any file the portal can serve).

## 6. Registry carries the blueprint

Context: the registry and `create_app()` held two parallel lists, so an app could
be listed and unreachable.
Decision: `PortalApp` holds the blueprint; `create_app()` registers every entry.
Consequence: one edit adds an app; a duplicate route fails at startup.
Rejected: auto-discovery by directory scan. Magic, harder to order, no benefit
for a handful of apps.

## 7. Per-app settings defaults

Context: the settings layer forced every app through the renderer's keys and
dropped unknown keys on read.
Decision: `get_app_settings(slug, defaults)` merges over app-owned defaults;
`update_app_settings` is a plain merge.
Consequence: an app owns its key set; the legacy migration is pinned to
`"html-render"`.
Rejected: a shared settings schema (couples unrelated apps).

## 8. One template shell and one shell module

Context: every app page repeated the header, logout, and status region; the
copies drifted.
Decision: `base.html` owns the document, status, palette, and `shell.js`;
`app_base.html` adds the app header. Apps supply content and a module.
Consequence: one place to change chrome; a per-app script error still surfaces
through the global handler.
Rejected: a JS component renderer (needs a build step) and per-app copies.

## 9. Command palette over navigation menus

Context: three apps today, more later; the owner works from the keyboard.
Decision: `Ctrl`/`Cmd`+`K` opens a filterable list fed by `/api/apps`.
Consequence: one extra endpoint and a dialog per page. It scales without
redesigning the home page.
Rejected: dropdown menus (mouse-first) and a search box on the home page only
(unavailable inside apps).

## 10. Export and import over an embedded database

Decision: the settings document is the backup format. Export downloads it;
import validates version and app slugs, then writes atomically.
Consequence: a backup is a file the user can read and diff.
Rejected: SQLite (a migration and a dependency for one document), per-app export
(no single restore path).

## 11. Waitress as the production server

Decision: `start.sh` runs `waitress-serve` unless `DEBUG=1`.
Consequence: no dev-server warning, four threads, one dependency, no build step.
Rejected: gunicorn (extra system dependency, worker management for no gain),
keeping the dev server (not a production server).

## 12. Health endpoint without paths

Decision: `/healthz` returns status, version, app count, and whether the data
directory is writable. Public.
Consequence: uptime checks work without a session; no filesystem paths leak.
Rejected: per-app probes (an app that fails to import already breaks startup).

## 13. Static assets revalidate

Decision: `Cache-Control: no-cache` on `/static/`.
Consequence: every load revalidates, so an edit is visible without cache
busting; 304 responses keep it cheap.
Rejected: long max-age without fingerprinted filenames (stale UI after deploy).

## 14. Whole-layout writes with stored ungrouped order

Context: the home page owns user-defined groups, and the client must be able to
drag any selection of cards between sections. The old layout stored only groups;
ungrouped order was derived from the registry, so reordering inside Ungrouped
was lost.
Decision: `PUT /api/settings/portal` accepts the whole `layout` document
(`groups` plus an ordered `ungrouped` list) and validates it strictly before one
atomic write. Reads normalise tolerantly and append any missing known app to the
end of `ungrouped`. The last write wins across tabs. A module-level
`threading.RLock` serialises settings read-modify-write in `db.py` because
waitress serves requests on several threads.
Consequence: a single client snapshot fully describes the order; a stale tab can
overwrite a newer arrangement, and the losing client rolls back to its last
confirmed layout on the next failure. If a second change is queued while a save
is in flight and the page is then closed, the queued keepalive write can race
the in-flight write; last write still wins. The trailing section is always
called Ungrouped, so that name is reserved for user groups.
Rejected: per-group endpoints and move operations (more round trips, partial
states), deriving ungrouped order from the registry (loses user reordering),
optimistic concurrency tokens (one user, no collaboration requirement).

## 15. Two numeric towers in the Calculator

Context: Standard and Scientific need real numbers and transcendental functions;
Programmer needs exact 64-bit words. A JS `Number` cannot hold
`0xFFFFFFFFFFFFFFFF`, and a `BigInt` cannot hold `0.1` or `sin(x)`.
Decision: two pure engines. `expr.js` evaluates doubles with a precedence
parser; `programmer.js` evaluates masked `BigInt` patterns with immediate
execution. Neither imports the other. `state.js` is the only place that converts
between them, and it refuses a lossy conversion with a visible notice instead of
truncating.
Consequence: Standard and Scientific are limited to 16 displayed significant
digits; the limit is stated in the requirements. Programmer values are exact at
every width. A single engine would either lose bit exactness or require a
vendored arbitrary-precision decimal library.
Rejected: a vendored bignum or decimal library (no bundler, no CDN, new supply
chain, more code than the app), one `BigInt` engine for all modes (cannot
represent fractions or trigonometry).

## 16. Precedence in Standard and Scientific, immediate execution in Programmer

Context: masking every intermediate value and applying operator precedence
cannot both hold; `2 + 3 × 4` differs between the two models.
Decision: Standard and Scientific parse a full expression and apply precedence
(`2 + 3 × 4 = 14`). Programmer applies each operator as it is pressed
(`2 + 3 × 4 = 20`), which matches the masking invariant and Windows Programmer.
Consequence: the two modes deliberately differ, and the requirement documents
both with test vectors. The Standard behaviour is the modern calculator
expectation and is visible in the expression line.
Rejected: immediate execution everywhere (no expression line, no parentheses,
no scientific functions), precedence everywhere (no meaningful word-size
masking).

## 17. Calculator preferences in `localStorage`, history in memory

Context: the portal stores per-app state in `settings.json` and exports it.
The calculator needs its last mode, angle unit, word size, signed flag, and
memory register across reloads, but none of it is shared between devices or
worth backing up.
Decision: those five fields live under
`localStorage["webtools:calculator:state"]` through the existing `storage.js`
helper. History, `2nd`, and the input base are session-only.
Consequence: the preference survives reload but is not part of the portal's
export/import, and clearing browser data resets it. The calculator adds no API,
no blueprint route beyond the page, and no `data/settings.json` key.
Rejected: a `GET`/`PUT` settings pair (more code and tests for a browser
preference), `sessionStorage` (loses the mode on every tab close).

## 18. Node test runner for the Calculator engines

Context: the engines are pure ES modules with no DOM dependency, and the
project's only test runner is pytest. Their arithmetic is the bug-prone part.
Decision: engine tests use Node's built-in `node --test`, in
`tests/js/calculator/`, with no dependency and no `npm install`. A root
`package.json` marks the modules as ESM for Node. A thin pytest wrapper runs
the suites with explicit file paths and fails when Node is missing, because a
silent skip would leave the arithmetic unverified.
Consequence: the project check needs Node 22 or newer in addition to Python.
The browser is unaffected by the root `package.json`.
Rejected: testing the engines only in the browser (not automatable), pulling in
Vitest or Jest (dependency and config for two files), re-implementing the maths
in Python (a second source of truth).

## 19. Calculator fills the window in both directions

Context: the calculator was capped at 1100px wide and 520px of keypad, centred,
with fixed key and result sizes. On a 1920 or 2560 window it sat in a narrow
strip with empty space on both sides and under the pad, and the user had to
scroll to reach the keys on shorter windows.
Decision: the page fills the window. `main.calculator` has no `max-width`; the
layout is `minmax(0, 1fr) clamp(280px, 22vw, 480px)` at ≥1000px; keypad columns
stay `1fr`; the keypad rows absorb the spare height (`docs/ui/calculator.md`
§2.1); and the readout and key labels scale with `clamp(min, k·vw, max)` where the
minimum is the old token value (§11.1). No new token and no new custom property.
Consequence: on a 2560px window the four keys are about 490px wide each and the
result caps at 72px, so the type stops growing before the keys do. The history
aside stops at 480px to keep its rows readable.
Rejected: keeping a content cap and centring (leaves the window half empty, which
is the complaint); capping the keypad around 900px and giving the rest to the
history (same complaint, one level down); adding width tokens to
`docs/ui/tokens.md` (the clamps are one-off functions, not a scale).

## 20. Split the Programmer panel instead of scrolling it

Context: Programmer carried the four base readouts above the pad and the 64-cell
ladder below it. Stacked, that is about 1390px of viewport — no laptop fits it, so the
mode always scrolled, while 700px of window width sat unused.
Decision: from 1280px the panel is a two-column grid
(`minmax(0,1fr) minmax(512px,560px)`): keypad left, ladder right; the memory strip,
width control and `NOT Lsh Rsh` share one flex row in a `.calc-controls` wrapper
that is `display: contents` everywhere else; the four base readouts sit on one
line; the ladder becomes 16 columns × 4 rows; and the pad becomes six columns ×
five rows. Bit cells drop to a 40px floor and stretch with the pad. The mode is
selected by `#calc-panel[data-mode="programmer"]`, written by `renderShell`.
`docs/ui/calculator.md` §6.6 and §6.3.
Consequence: Programmer fits from 675px of viewport, so a 768px-tall laptop
(≈681px) now fits it with 6px to spare; 1440 × 900 and 1080p fit with room. Below
1280px wide it stacks and needs about 1334px, because a 512px ladder column plus
six key columns will not fit a narrower page. A 720px-tall laptop still scrolls by
about 40px.
Rejected: keeping the 5 × 6 pad (one row too tall for a 768px window); an 8 × 8
ladder beside the pad (336px tall, which becomes the binding height); a 16-column
ladder narrower than 512px (cells fall under the 32px width floor); hiding the
base readouts at short heights (they are the mode's output).

## 21. Open-folder tabs live in app settings, not localStorage

Context: switching folders in the HTML Renderer required opening the file rail
and using its `<select>`. The user asked for a tab bar of open folders at the
top of the pane. The active folder is already persisted server-side as
`settings.root`, the saved folders as `settings.folders`, and the last viewed
file as `settings.last_tool`.
Decision: the open tabs are a new ordered `tabs` list of folder paths in
`apps["html-render"]`, written through `PUT /apps/html-render/api/settings`
(`docs/contracts/api.md`). `root` remains the single active-folder record; the
tabs are client-ordered, appended on open, and removed on close. Tabs carry no
per-folder file memory: a switch clears the selection, the filter, and
`last_tool`. `docs/ui/html-render-rail.md` holds the strip's spec.
Consequence: the tab list survives a browser change and cannot drift from
`root` or `folders`; the API contract and `blueprint.py` validation grow by one
field and a normalisation rule (`tabs` ⊆ `folders`; a `root` that is a saved
folder is always in `tabs`). Closing a tab whose folder vanished still writes, because `tabs`
validation does not touch the disk.
Rejected: tabs in `localStorage` (two stores drift across windows and
browsers, and a transient `settings` error could wipe them); per-tab file
memory (another persisted record, competing with `last_tool`, and every write
path would need to keep both in step).

## 22. Folder icons default to the nickname's letter, overridable per folder

Context: the open-folder tabs live as vertical tiles in the left edge strip,
widened to 52px (`docs/ui/tokens.md`), beside the two rail toggles. A 24px
tile only fits a letter or glyph, not a nickname, and the user asked for a
real icon to be settable in addition to the default.
Decision: each saved folder entry gains an optional `icon` field holding a
built-in icon id from a fixed 32-entry allowlist; null or absent means the
letter default — the first character of the nickname, uppercased. The icon is
chosen in the folder manager's edit form through a visual radio-tile grid that
shows every glyph, and validated on `PUT` against the allowlist
(`docs/contracts/api.md`). The tile shows the folder's `icon` or letter; the
nickname is its tooltip and accessible name. The horizontal tab strip above
the pane was removed later: the edge tiles are the one rendering, and closing
moved onto the tile (close badge on hover/focus, `Backspace`/`Delete`).
Consequence: the folder entry shape and its strict-write validation grow by
one optional field; no image upload, no file on disk, no new route.
Rejected: uploaded image files (storage, MIME handling, and a serving route for
a decorative glyph); a free-text emoji field (no stable rendering across the
user's machines, and the letter default covers the common case).

## 23. The edge strip's file-list toggle is removed; tiles and manager rows select the folder

Context: after the open-folder tabs landed, the file rail had three ways to pick a
folder (its own `<select>`, the workspace tiles, and — with the new rows — the
folder manager) and the edge strip carried a toggle for the file rail plus a
toggle for the manager plus the tiles.
Decision: the file-list edge toggle is removed. A workspace tile click activates
its folder and opens the file rail; a tile whose folder is already shown while
the file rail is open does nothing. A folder manager row becomes clickable and
does the same (adds its tile if absent, activates, opens the file rail); the
edit and delete buttons on the row do not. The file rail's folder `<select>` and
path line are removed; its filter, sort, file list, and reload control stay. The
edge strip holds the manager toggle, separator, and tiles. With no stored
`webtools:active-rail` the page opens the manager. `docs/ui/html-render-rail.md`
holds the spec. No API or settings shape changes.
Consequence: one selection gesture (activate a workspace) and one place to add
or remove saved folders; the file rail is a view of `root`, not a chooser. The
first visit shows the manager because it is the only remaining way to add the
first folder. The manager toggle keeps its disclosure behaviour, including
closing to `none`.
Rejected: keeping the `<select>` beside the tiles (two controls for one value,
and the selector's options are the same saved folders the manager shows);
tile click toggling the file rail closed (the user asked for no toggle — closing
is the manager toggle's job); opening the file rail only on manager-row click
(tile click must also show the folder's files, per the user).

## 24. Below 760px the HTML Renderer sidebar is an overlay drawer

Context: at ≤760px the open rail was stacked above the pane in a flex column,
capped at 45% of the height with a 200px floor. On a 360×640 phone that is up
to 288px of sidebar and about a 300px pane; the rail is navigation, so it
should not take half the document.
Decision: below 760px the open rail (manager or file list) is an absolutely
positioned drawer under the 56px edge strip, `min(360px, calc(100vw -
var(--handle-w)))` wide, with the shared `--shadow` and a `--scrim` button
(`#rail-scrim`, `Close the sidebar`) over the remaining pane. The pane keeps
the full height in every state, with `inert` while a drawer is open. A stored
`webtools:active-rail` boots the drawer closed on narrow (first visit still
opens and stores `manager`); narrow interactions never write that key; choosing
a file closes the drawer on probe success and focuses the tool iframe; the
scrim, `Escape` (when unconsumed and no dialog/menu owns it), the manager
toggle, and (on narrow) a first tap on the active tile close it. `rails.js`
gains an optional `narrow: { query, inert, scrim }` config and `isNarrow()`, with one
`matchMedia` listener that closes the drawer on entering the narrow range
(focus to the manager toggle if focus was inside it), reapplies the stored
value on leaving it, and toggles `inert` on the pane.
`docs/ui/html-render-rail.md` decision 27 and §Responsive hold the spec. No
API, settings, or storage-key change.
Consequence: one more colour token (`--scrim`); one `matchMedia` query in
`rails.js`; the narrow boot no longer reopens the last open rail over the
document. Rejected: the stacked sidebar (eats up to 45% of the height); a
full-width swap without a scrim (no visible way back); a bottom sheet (still
eats height); booting narrow from the stored open rail (drawer covers the
document on load); letting narrow interactions persist (a phone dismissal
would change the desktop sidebar).
