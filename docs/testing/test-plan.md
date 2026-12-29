# Test plan

Host-only, pytest. No hardware involved.

## Isolation

`tests/conftest.py` creates `tempfile.mkdtemp()` for the data directory and a
second one for a fixture tool tree, sets `WEBTOOLS_DATA_DIR` and
`WEBTOOLS_ALLOWED_ROOTS` before `create_app()`, and removes both afterwards. The
real `data/` is never touched.

Fixtures: `app`, `client`, `authed` (has run setup and logged in), `tool_tree`.

`tool_tree` layout:

```
tools/
├── index.html
├── uart.html
├── notes.md
├── style.css
├── .hidden.html
├── .git/config.html
└── adc/scope.html
```

All app endpoints live under `/apps/html-render/`.

## Cases

### Auth

- status on a fresh app reports `configured: false`
- setup creates the account and authenticates the session
- setup twice returns 409
- setup rejects a short password, an empty username, a non-string password, and
  a password over 1024 chars
- setup succeeds from any address, loopback or LAN
- login with a wrong password returns 401 and leaves the session anonymous
- login with the right password returns 200
- logout clears the session
- `/` redirects to `/setup` when unconfigured, `/login` when unauthenticated
- every `/api/*` route returns 401 when unauthenticated
- session cookie is `HttpOnly` and `SameSite=Lax`
- a corrupt `users.json` reports `configured: true`, refuses setup with 409, and
  does not raise on status

### Folder scan

- lists `.html` and `.htm` recursively, sorted by relative path
- matches uppercase `.HTML`
- ignores `.css`, `.js`, `.md`, dotfiles, and `.git/`
- `~` expands
- the allowed root itself scans successfully (commonpath equality)
- 404 for a missing path and for a file path
- 403 for a directory outside the allowed roots
- 403 for `../` traversal
- 400 for a non-string `path`
- empty folder returns `tools: []`, not an error
- a tree over `MAX_TOOL_ENTRIES` returns `truncated: true` and stops at the cap
- a symlinked directory pointing outside the root is skipped

### Settings

- GET returns nulls and `token: null` on a fresh app
- PUT stores `root` and `last_tool`; GET reflects them and returns a token
- PUT rejects a root outside the allowed roots with 403
- PUT rejects unknown keys, wrong types, an absolute `last_tool`, and a
  `last_tool` containing `..` with 400
- PUT stores `folders`, deduplicates them, and rejects a folder outside the
  allowed roots with 403
- PUT stores a nickname and defaults a blank one to the folder basename
- every id in `FOLDER_ICONS` is accepted on PUT, and the 32 ids are the ones
  documented in `docs/contracts/api.md`
- PUT stores a folder `icon` from the allowlist and returns `icon: null` when
  omitted or null
- PUT rejects an unknown or non-string `icon` with 400
- a stored unknown `icon` reads back as `null`
- PUT rejects a nickname longer than `MAX_FOLDER_NAME_LEN`
- PUT rejects a non-list `folders`, a non-object entry, and unknown entry keys
- legacy string `folders` entries read back with a derived nickname
- PUT stores `tabs` in order and returns them on GET
- PUT deduplicates `tabs` keeping the first occurrence
- PUT rejects a non-list `tabs`, a non-string entry, more than 50 tabs, and a
  tab that is not in the resulting `folders` with 400
- PUT rejects a tab outside the allowed roots with 403
- PUT accepts a tab whose folder no longer exists on disk when sending `tabs`
  alone (closing a dead tab)
- PUT of `folders` without `tabs` prunes tabs that are no longer saved
- PUT of `folders` and `tabs` together validates tabs against the new folders
- PUT of a non-null `root` appends it to `tabs` when missing
- PUT of a null `root` leaves `tabs` unchanged
- read tolerance: a stored `tabs` with non-strings, duplicates, unknown paths,
  or a missing `root` reads back normalised
- a corrupt `settings.json` reads as empty and does not raise
- a legacy top-level `root`/`last_tool` document is migrated under `apps["html-render"]`
- writes are namespaced under `apps.<slug>`

### Tool serving

- serves an HTML file with `text/html`
- serves a sibling `.css` with `text/css`
- unknown extension serves `application/octet-stream`
- 404 on a token that does not match the current root
- 404 after the root changes, for a token from the previous root
- 403 for a symlink that leaves the configured folder
- 404 for a `rel` containing `..`, for a dotfile, and for a missing file
- 404 for a symlink inside the root that points outside it
- 404 when no root is configured
- 401 when unauthenticated
- response carries `X-Content-Type-Options: nosniff`, `Referrer-Policy:
  no-referrer`, `X-Frame-Options: SAMEORIGIN`, and `Cache-Control: no-store`
- a file above `MAX_TOOL_BYTES` returns 413

### Portal API and shell

- `/api/apps` requires auth and lists every registry app with url and icon
- `/api/settings/export` returns the settings document
- import restores an exported document
- import rejects a wrong version, an unknown app slug, and a missing document
- import and export require auth
- `/healthz` is public, reports status/version/apps/data_writable, and never
  contains the data path
- `/settings` redirects when unconfigured or signed out and returns 302 to
  `/settings/general` when signed in
- `/settings/groups` applies the same redirects and returns 302 to
  `/settings/apps` when signed in
- `GET /api/settings/portal` requires auth and returns `{title, layout}` with the
  normalised canonical layout
- `/settings/general` renders the title form, Data, About, and the shared subnav
  with General marked `aria-current="page"`; it loads
  `/static/js/settings/general.js` and not `layout.js`
- `/settings/apps` renders the Apps & groups loading state and the shared subnav
  with Apps & groups marked; it loads `/static/js/settings/apps.js` and not the
  title form
- neither subpage contains a hash link or loads the retired `settings/index.js`
- `/static/` responses carry `Cache-Control: no-cache`
- home and app pages load `shell.js` and the palette, and contain exactly one
  logout button and one status region
- login and setup do not render the palette button

### Home layout

Backend (owned by the pytest suite):

- `normalize(raw, known)` always produces input that `validate` accepts, for
  arbitrary stored values: missing, null, non-dict, bad groups, bad ids, bad
  names, duplicate ids and names, unknown slugs, duplicate slugs, and a stored
  order in `ungrouped`.
- `validate` rejects: non-object layout, unknown layout key, missing or non-list
  groups, more than 12 groups, group not an object, unknown group key, bad or
  duplicate id, empty/oversized/control-character/duplicate name, the reserved
  name `Ungrouped`, non-list or unknown/duplicate app slugs, and non-list or
  unknown/duplicate ungrouped. `normalize` drops a stored `Ungrouped` group and
  falls its apps back to ungrouped.
- `validate` trims names and appends missing known slugs to `ungrouped` in
  registry order without rewriting supplied slugs.
- No stored layout: `/` renders the flat grid, `data-index="1"`, and no
  "Ungrouped" text.
- A stored layout renders group names, `data-group-id`, the trailing Ungrouped
  section, and `data-index` renumbered in display order.
- `GET /api/apps` follows display order.
- Layout PUT persists canonical groups and ungrouped; response carries both.
- Title-only and layout-only PUT do not clobber each other.
- Unknown top-level key and every layout validation failure return 400.
- Corrupt stored layout still renders the flat page.
- Export contains the normalized layout and drops `apps` entries for slugs no
  longer in the registry, so the export re-imports cleanly; import round-trips;
  an invalid layout import returns 400 with `Settings contain an invalid
  layout: …`.
- The home page still loads `/static/js/home.js`.

Manual frontend checklist (desktop only):

1. Create two groups; rename one; create a third and cancel its rename with
   `Escape`; delete a group and confirm its apps appear at the end of Ungrouped.
   Start a rename and click another group's button or an app card: the first
   click must act, not be swallowed by the commit. Typing `Ungrouped` must be
   rejected with the reserved-name message.
2. Drag within a group, between groups, onto an empty group, and into and out of
   Ungrouped. Check `.drop-before`/`.drop-after` and `.drop-hover`.
3. Multi-select with `Ctrl`/`Cmd`+click and with `Shift`+click; drag the
   selection across sections. Check the order is preserved.
4. Click empty space and press `Escape`; the selection clears. Click a group
   button; the selection does not change.
5. Focus a card and press `Space`; the status line announces the toggle.
6. `Alt`+`↑`/`↓` moves the selection within its section. `Alt`+`←`/`→` moves it to
   the adjacent section and appends. Boundaries do nothing. Focus stays on the
   moved card. Browser history does not navigate.
7. After a reorder, `1`–`9` still open the shown card.
8. Drop a card in its own slot: no PUT is sent and no status flash appears.
9. Open the palette, then reorder in another tab or dispatch the reorder event;
   the palette reorders without a refetch.
10. Drop a card and immediately open an app: the layout survives the navigation
    through the keepalive flush.
11. Stop the server or force a PUT failure: the layout rolls back and the status
    line says `Could not save the layout. Your change was undone.`
12. Check the browser console for CSP violations; there should be none.

### Unified Settings page

Backend and page coverage (owned by the pytest suite):

- `GET /api/settings/portal` returns 401 JSON when unauthenticated.
- `GET /api/settings/portal` returns the title and canonical layout after a
  title change, a layout change, and a corrupt stored layout.
- `GET /api/settings/portal` appends missing registry apps to `ungrouped` and
  trims stored names, matching the `PUT` response.
- `PUT /api/settings/portal` still returns the same canonical `portal` object.
- `/settings` and `/settings/groups` redirect to `/setup` when unconfigured and
  to `/login` when signed out.
- `/settings` returns 302 to `/settings/general` for a signed-in user.
- `/settings/groups` returns 302 to `/settings/apps` for a signed-in user and
  never renders the retired page.
- `/settings/general` renders one `h1`, the title form, Data, About, and the
  shared subnav with General marked. `/settings/apps` renders one `h1`, the Apps
  & groups section in the initial loading state, and the shared subnav with Apps
  & groups marked.
- `/` loads `/static/js/home.js` and `/static/js/home/menu.js`; it has no
  `.home-more` or `.app-group-more` buttons, and contains `#context-menu` and
  `#context-submenu`. Right-click and `Shift+F10` open the menu.
- No server-rendered page contains an inline `<script>`, `<style>`, or `style=`
  attribute.

Manual frontend checklist (desktop unless stated):

1. Title: type a new value and confirm `Unsaved changes`, an enabled Save, and
   zero requests. Submit and confirm `Saving…`, then `Title saved.`, a disabled
   Save, and updated `[data-brand]` nodes and `document.title`. Invalid values
   show the inline copy with no request. A rejected save shows the server
   message and `Not saved.`
2. Title responsive: the input, Save button, and state line stay usable at
   320px; no horizontal scroll. Check light and dark.
3. Subnav: the General and Apps & groups tabs switch subpages; the current tab
   has `aria-current="page"` and the active style. At 320px the tabs wrap without
   horizontal page scroll.
4. Apps & groups: confirm loading skeletons, then both panels. Force either GET
   to fail and confirm one alert with `Retry`; after retry success focus moves to
   New group, to Create a group when empty, or to the Groups heading at the
   limit.
5. Groups panel: create a group and confirm the rename input is focused and
   selected. Commit with `Enter`, cancel with `Escape`, and commit by tabbing
   away. Duplicate, empty, control-character, and `Ungrouped` names keep the
   input open with the right row error. After a rename committed by blur, the
   Apps panel section head, row group labels, and every group select option show
   the new name without a manual reload.
6. Groups panel: move a group up and down and confirm focus stays on the same
   control, or on Rename when the move button becomes disabled at a boundary;
   Delete moves its apps to the end of Ungrouped and focus lands on the next
   Delete, else the previous, else Create a group. No app setting is lost.
7. Apps panel: sections render in layout order with each group's name and count,
   then Ungrouped. Each row shows the app name, its current group, up/down, and a
   group select listing every group plus Ungrouped. Up/down swap within the
   section and are disabled at the ends. Changing the select moves the app to the
   end of the chosen section. Focus returns to the same control on failure.
8. Apps panel states: with no groups the select contains only Ungrouped and is
   disabled; every app still lists under Ungrouped. Empty groups still render a
   section head; an empty registry shows its own empty state.
9. Autosave: while a PUT is in flight the chip reads `Saving…`; on success
   `All changes saved`; force a failure and confirm the panels roll back, the
   chip reads `Could not save — change undone.`, and the status line reports the
   undo. Make several quick moves and confirm at most one follow-up PUT.
10. Limit: reach 12 groups and confirm New group is disabled with the limit line
    and `aria-describedby`, and rows remain operable.
11. Data: Export downloads `webtools-settings.json`. Import a valid file and
    confirm the reload, `Settings imported.`, and the removed query flag. A
    non-JSON file sends no POST and reports the parse error. A rejected import
    leaves the page unchanged and resets the file input.
12. Home: no `.home-more` or `.app-group-more` buttons exist; group heads show
    only name and count. Right-click, `Shift+F10`, and the `ContextMenu` key open
    the context menu; the native menu is suppressed inside `main.home`.
    Confirm focus returns to the card, the group's first card or head, the Apps
    heading for the page menu, and the first app after deleting the last group.
    Drag/drop, multi-select, `1`–`9`, and `Alt`+arrow moves still work.
    Manage groups opens `/settings/apps`.
13. Home footer: select a card; the selection message appears in the footer bar
    and the hint hides. Deselect the last card or press `Escape`; the status
    clears and the hint returns. There is exactly one status region and no
    second bottom bar.

### Time Zones

Owned by `tests/test_timezone.py`:

- `/apps/timezone` redirects to `/setup` when unconfigured and to `/login` when
  signed out; signed in it returns 200 with one `h1` reading `Time Zones`, the
  page module, the icon, grouped zone options, every stable DOM hook, and no
  inline script, style tag, or `style=` attribute. A trailing slash is accepted.
- `GET` and `PUT /apps/timezone/api/settings` return the JSON 401 envelope when
  unauthenticated.
- A fresh app returns `{"cities": [], "format": "24h", "warnings": []}`.
- Read normalization trims, drops unknown zones with `invalid_zone`, collapses
  duplicates, truncates to 5 with `over_limit`, and maps a bad format to `24h`.
- A valid PUT stores cities and format and returns the full canonical settings;
  partial puts preserve the other key; unknown request keys are ignored.
- Every validation copy in the API contract is exercised, including the order of
  checks: shape, recognized keys, cities shape, item type, allowed set, limit,
  duplicates, format. Failed writes leave the stored settings unchanged.
- The registry lists the app on `/` with its description and icon.

Manual browser checklist:

1. Fresh account: the page seeds the browser zone with one PUT, shows the
   first-visit hint, and adding a second city removes it.
2. Add, remove, and set as reference send one PUT each and move focus to the
   documented target; a forced failure leaves the list unchanged, shows the
   save-chip error, and returns focus to the failing control.
3. Meeting date/time inputs re-render every city, the timeline selection, the
   working count, and the gap/fold notice. New York 2026-03-08 02:30 shows the
   gap notice; 2026-11-01 01:30 shows the fold notice.
4. The 24-hour toggle changes now clocks, meeting lines, summary, timeline cells,
   and timeline headers; a forced failure reverts every time and keeps focus on
   the checkbox.
5. The clock ticks once per second while visible and stops while hidden; coming
   back renders immediately. It never rebuilds the list or timeline.
6. Clearing the date or time shows `Choose a date and time to compare.` and
   clears the selected column. Removing all cities shows the empty state and
   focuses `Use my time zone`; that button reseeds one city.
7. At 320px the page does not scroll horizontally; only the timeline region
   scrolls. Every interactive target is at least 44×44px, and the timeline
   region is keyboard-focusable with no focusable cells.
8. The browser cannot format a server zone: the row says
   `Not available in this browser`, the timeline row shows `—`, and the working
   count reports the unsupported city.

### Calculator

Owned by `tests/test_calculator.py` and `tests/js/calculator/`:

- `/apps/calculator` redirects to `/setup` when unconfigured and to `/login`
  when signed out; signed in it returns 200 with one `h1` reading `Calculator`,
  the page module, the icon, the template-owned hooks listed in
  `docs/architecture/calculator-frontend.md` §10, and no inline script, style
  tag, or `style=` attribute. A trailing slash is accepted.
- The registry lists the app with its description and icon; the app-count,
  layout, and home-grid assertions in `tests/test_portal.py` and
  `tests/test_pages.py` include it.
- `GET /apps/calculator/api/settings` and any other `/apps/calculator/api/*`
  return the portal's JSON 404, not HTML, because the app has no API.
- The page has no `<form>`, and the calculator module makes no request. The
  shared shell still fetches `/api/apps` for the palette; that is not the app's
  call and is excluded from the assertion.

Node unit tests, run by `tests/test_calculator_engine.py`:

- `expr.test.js`: precedence and associativity, unary minus, percent contexts,
  function domains, factorial range, `0^0`, overflow, syntax errors, the
  display thresholds, 16-significant-digit rounding, `-0`, and the
  `0.1 + 0.2` case.
- `programmer.test.js`: masking at all four widths, base formatting including
  BIN grouping, signed interpretation, immediate-execution arithmetic,
  division and modulo by zero, shifts at and above the width, `NOT`, negate,
  width truncation, bit flips, and both conversion directions at their
  boundaries (`2^53`, `2^63`, `-2^(w-1)`).
- `keys.test.js`: unique ids, every action present in `ACTIONS`, unique keyboard
  bindings per mode, base gating for digits, and the grid spans used by `=` and
  `0`.
- `codes.test.js`: every `ERR` and `NOTICE` code has exactly one message, the
  message table has no extra entry, and every code is reachable from a test
  vector in this plan.
- `state.test.js`: mode carry and refusal, memory actions across modes, the
  exact-value history round trip (including `1e+21`), history cap and per-mode
  isolation, and persistence validation for a missing, corrupt, and partially
  invalid record.

Manual browser checklist:

1. Standard: `2 + 3 × 4 =` shows `14`; `200 + 10%` shows `220`; a second `=`
   does nothing.
2. Scientific: `-2^2` shows `-4`; `2^3^2` shows `512`; DEG/RAD/GRAD changes
   `sin(30)` from `0.5` to `-0.988…` to `0.5`; `2nd` swaps the trig labels and
   their results; `sin(π)` shows `0`.
3. Programmer: HEX/DEC/OCT/BIN show the same value; at BYTE, `FF` signed shows
   `-1` in DEC; `NOT 0` shows `FF`; shifting by the width shows `0`; the bit
   ladder flips the same value.
4. Width change from WORD to BYTE with `0x1234` shows `34` and the truncation
   notice; toggling signed changes no bits.
5. Mode switch: `-1` at BYTE carries to Standard as `-1`; `0.5` is refused into
   Programmer with the notice; a 64-bit value above 2^53 is refused out of
   Programmer with the notice.
6. Memory: `MS`, `MR`, `M+`, `M−`, `MC`, the `M` marker, and reload persistence.
7. History: one list per mode, click-to-reuse, Clear history, empty after
   reload.
8. Keyboard: digits, operators, `=`, `Enter`, `Backspace`, `Delete`, `Escape`,
   `Alt+1..3`, and the Programmer `& | ~ ^ < >` keys match the buttons.
9. Focus and announcements: one tab stop per grid, arrow movement, the result
   announced once after `=`, errors announced once, notices on their own
   region.
10. Responsive: 320px, 560px, 760px, 1000px, and 200% zoom; no horizontal page
    scroll; every target at least 44×44px; dark theme; no CSP violation.

### Pages, registry, and markup

- `/` lists every registry entry and links to each app page
- `GET /apps/html-render` renders for a signed-in user and redirects otherwise
- the home page and the renderer page both carry the CSP and load their own module

- the renderer page contains the sandbox attribute **without**
  `allow-same-origin`
- the renderer page has `lang="en"`, an iframe `title`, and a CSP header
- the renderer page contains the edge-strip tab hooks (`#edge-tabs` group with
  `aria-label="Open folders"`, the `.edge-sep` separator) and no inline script
  or style
- both sidebars open with one `header.sidebar-header` holding the title
  (`h2.sidebar-title`; the file rail keeps `id="rail-heading"`) and one
  `button.sidebar-close` named `Close the folder manager` / `Close the file
  list`, with no `aria-expanded`; the file rail has no `.rail-heading-row` and
  its sort select is inside `.rail-sort-row`
- `/` and the app page redirect as specified in the API contract

### Renderer rails and open-folder tabs (manual browser)

1. First visit with no stored rail choice opens the folder manager; the edge
   strip shows the manager toggle, the separator, and no file-list toggle and
   no tiles. `/` opens the file rail and focuses the filter.
2. Adding a folder via the manager's add form opens it, opens the file rail on
   its files, adds its tile, and activates it. Clicking a manager row also opens
   that folder as a workspace and switches to the file rail; the pencil and
   trash buttons still open the edit form and delete without opening the folder.
3. Clicking a non-active tile rescans that folder, clears the filter and the
   selected file, activates the tile, and opens the file rail. Clicking the
   active tile while the file rail is shown does nothing (no rescan, no clear,
   no close); double-clicking that active tile closes the file rail (`none`);
   double-clicking an inactive tile leaves it open after opening it. Clicking
   the active tile while the manager is open only switches to the file rail.
   The manager toggle swaps `files → manager`, closes `manager → none`, and opens
   `none → manager`. Both sidebars open with the shared header: the title
   (`Folder manager`; the open workspace's name, or `Files` when none is open)
   on the left and the close button
   (`Close the folder manager` / `Close the file list`) on the right. Pressing
   the close button closes to `none` from either rail (persisted on desktop,
   never written on narrow) and focuses `#manager-toggle`; the edge strip still
   reopens the manager or the file rail. The close button is the first tab stop
   inside the open sidebar and has no `aria-expanded`.
4. The file rail has no folder select or path line; its shared header holds the
   open workspace's name (the nickname, else the path base — the active tile's
   label; `Files` when no folder is open) and its close button, its filter row
   holds the filter and the reload icon, and its sort row holds the sort select
   right-aligned; the list and the empty state remain. Opening, renaming, or
   re-pathing a folder updates the title with the tile label; the file count is
   not shown in the title (the truncated footer still reports the limit). The
   manager's saved-list heading reads
   `Saved folders` as an `h3` under the `Folder manager` title. The manager's
   list does not reorder on open.
5. Close an inactive tab (badge or `Backspace`/`Delete` on the focused tile):
   nothing else changes. Close the active tab: the next tile down activates,
   else the one above. Close the last tab: `#edge-tabs` and the separator hide,
   the pane empties, and a reload restores no folder and no tabs.
6. Reload with tabs open: the tiles and the active tab come back; the last
   viewed file of the active folder is reopened if it still exists. Above
   760px a stored `webtools:active-rail` of `manager`, `files`, or `none` is
   restored; the legacy flag pair maps once as specified. Below 760px a stored
   choice boots the drawer closed (`none`) without changing the stored value; a
   first visit with no stored value opens the manager drawer and stores
   `manager`.
7. Remove the active folder in the manager: its tile disappears, the existing
   removed-folder notice shows, remaining tiles stay with none active. Rename a
   folder or edit its path: the tile's accessible name or row path follows.
8. A tab whose folder was deleted on disk reports the scan error in the status
   line and can still be closed; closing it writes `tabs` alone and succeeds.
   A manager-row click that fails keeps the manager open and reports in the
   status line.
9. Keyboard and accessibility: `#edge-tabs` is a group labelled `Open folders`;
   every tile is a native button, the active one carries `aria-current="true"`
   and `aria-keyshortcuts="Alt+ArrowUp Alt+ArrowDown Backspace Delete"`; the close badge is reachable
   after its tile in tab order and its name is `Close {name}`; closing a
   focused tile moves focus to the tile now at that index, else the last tile,
   else `#manager-toggle`; a manager row is a native button named
   `Open {name}` followed in tab order by its edit and delete buttons; focus
   outline from `--focus-ring`; dark theme; no CSP violation.
10. Edge strip: the 56px left bar shows the manager toggle and, below a
   separator, one 36×28 slot per open tab with a 28px tile — the nickname's
   first letter by default, a built-in icon after it is set in the manager's
   edit form. The close badge appears on tile hover and `focus-within`; active
   tile is the solid accent fill with `--accent-fg`. The icon picker is a
   visual radio grid showing all 32 glyphs (one tab stop, arrows move the
   choice, selected tile in the accent fill, scrolls at 180px); the preview
   tile and `Letter (x)` label follow the nickname draft; saving persists
   `icon` and survives reload; `icon: null` shows the letter again. The tile
   list scrolls when it overflows and at ≤760px the strip is a horizontal row
   whose tiles keep their full focus ring and badge halo.
11. Narrow drawer (≤760px, at 360×640 and 760×800): with either drawer open the
    sidebar is an overlay of `min(360px, 100vw - 56px)` under the strip, the
    scrim covers the pane to its right, the pane keeps the full height behind it
    and carries `inert`; the pane header still wraps (`pane-path` on its own
    row). Tapping the scrim, pressing the drawer's header close button, pressing
    `Escape` (with no edit form open, empty
    filter, no drag, no dialog/menu), or pressing the manager toggle closes the
    drawer and returns focus to `#manager-toggle`. Choosing a file keeps the
    drawer open until the probe succeeds, then closes it without writing
    `webtools:active-rail`, shows the pane, and focuses `#tool-frame`; a failed
    probe leaves the drawer open with focus on the row; a reload with
    `last_tool` (restore) does not close a first-visit manager drawer and never
    moves focus. On narrow, opening, toggling, scrim/`Escape` closes and file
    picks never write `webtools:active-rail`; a stored valid value boots the
    drawer closed; a missing/invalid value opens the manager and stores
    `manager`. Tapping the active tile while the file drawer is open closes it
    on the first tap only (a double tap does not reopen it); double-click does
    nothing. The edit form's `Escape` cancels the edit, the filter's `Escape`
    clears text, and `Escape` in the command palette or account menu affects
    only that surface — all leave the drawer open; `Escape` with focus in the
    add form closes the drawer and keeps the draft. Resizing narrow → wide
    applies the stored rail and clears `inert`; wide → narrow closes the drawer
    and moves focus from the drawer/scrim to the toggle; the drawer shows no
    pre-JS flash on reload.
12. Selection/focus channels: hover (`--row-hover`), active (accent fill), and
   focus ring are all visibly different on both active and inactive tiles; the
   badge ring sits on its surface halo, never on the accent fill.
13. Reorder: dragging a tile shows an insertion marker and drops it at the new
   slot; a click without drag still opens the folder; dropping on itself or
   outside changes nothing and writes nothing; the close badge is not
   draggable; `folders` order is unchanged; reload keeps the new order. With a
   tile focused, `Alt+↑`/`Alt+↓` moves it one slot, focus follows, the ends are
   no-ops, and the move is saved; a save failure restores the old order and
   reports in the status line. The active tile keeps its accent fill and
   `aria-current` at the new position. At 360px drag is horizontal.

### Error envelope

- an unknown `/api/nope` returns JSON `{ok: false}` with 404, not HTML
- a wrong method on `/api/settings` returns JSON, not HTML
- `/tool/` with an empty rel returns 404 JSON

## Running

```sh
python -m pytest tests/ -q
```

The calculator engine suites also run from Node directly:

```sh
node --test tests/js/calculator/*.test.js
```

`tests/test_calculator_engine.py` runs them with explicit file paths and fails
when `node` is missing. Minimum Node is 22.

Static analysis is not configured for this project.
