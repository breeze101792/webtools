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
- PUT rejects a non-list `folders` and a non-string entry with 400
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
- `/settings` redirects when unconfigured or signed out and renders when signed in
- `/settings/groups` uses the same redirects and renders when signed in
- `GET /api/settings/portal` requires auth and returns `{title, layout}` with the
  normalised canonical layout
- the settings hub renders the four cards, the `Apps &amp; groups` card link,
  Export, and the version
- the groups page renders both panels' skeletons, panel heads, and module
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

### Settings hub and Apps & groups page

Backend and page coverage (owned by the pytest suite):

- `GET /api/settings/portal` returns 401 JSON when unauthenticated.
- `GET /api/settings/portal` returns the title and canonical layout after a
  title change, a layout change, and a corrupt stored layout.
- `GET /api/settings/portal` appends missing registry apps to `ungrouped` and
  trims stored names, matching the `PUT` response.
- `PUT /api/settings/portal` still returns the same canonical `portal` object.
- `/settings` and `/settings/groups` redirect to `/setup` when unconfigured and
  to `/login` when signed out; both render when signed in.
- `/settings` shows the four cards, the `Apps & groups` heading, the summary for
  zero and one group, and the link to `/settings/groups`; the max-12 variant
  stays a manual check.
- `/settings/groups` loads `/static/js/groups.js`, renders the Groups panel, and
  contains the Apps panel (`apps-panel`, `apps-body`, `apps-heading`).
- `/` loads `/static/js/home.js` and `/static/js/home/menu.js`; it has no
  `.home-more` or `.app-group-more` buttons, and contains `#context-menu` and
  `#context-submenu`. Right-click and `Shift+F10` open the menu.
- No server-rendered page contains an inline `<script>`, `<style>`, or `style=`
  attribute.

Manual frontend checklist (desktop unless stated):

1. Hub: save a title and confirm every `[data-brand]` node and `document.title`
   update, then the status line reads `Title saved.` `#portal-title` has
   `required` and `maxlength="40"`, so native validation blocks empty and
   over-40 submits; verify that, then exercise the server-error path through
   `PUT /api/settings/portal` with an invalid title and confirm the message
   format `#portal-error` displays. Export downloads
   `webtools-settings.json`; import restores it.
2. Hub responsive: four cards form 2×2 above 720px and one column below the
   width where 320px cards stop fitting; no horizontal scroll at 320px. Check
   light and dark.
3. Apps & groups page: confirm the title and heading read `Apps & groups`, the
   back link returns to `/settings`, and no management control appears on home.
4. Groups panel: create a group and confirm the rename input is focused and
   selected. Commit with `Enter`, cancel with `Escape`, and commit by tabbing
   away. Duplicate, empty, control-character, and `Ungrouped` names keep the
   input open with the right row error. The input's `maxlength="40"` makes an
   over-long typed name unreachable.
5. Groups panel: move a group up and down and confirm focus stays on the same
   control, or on Rename when the move button becomes disabled at a boundary;
   Delete moves its apps to the end of Ungrouped and focus lands on the next
   Delete, else the previous, else New group. No app setting is lost.
6. Apps panel: sections render in layout order with each group's name and count,
   then Ungrouped. Each row shows the app name, its current group, up/down, and a
   group select listing every group plus Ungrouped. Up/down swap within the
   section and are disabled at the ends. Changing the select moves the app to the
   end of the chosen section. Focus stays on the moved app's control; at a
   boundary it moves to the group select, or the row when no groups exist.
7. Apps panel: with no groups, the select contains only Ungrouped and is
   disabled, and every app still lists under Ungrouped. Empty groups still
   render a section head.
8. Apps panel states: block either GET and confirm the load-error block with
   `Retry`; an empty registry shows its own empty state; the initial skeleton
   becomes sections and rows.
9. Apps panel update: create, rename, delete, and reorder groups and confirm the
   Apps panel section heads, counts, and pickers update immediately; rename
   updates in place, the other group changes redraw it.
10. Apps & groups autosave: while a PUT is in flight the chip reads `Saving…`;
    on success `All changes saved`; force a failure and confirm both panels roll
    back, the chip reads `Could not save — change undone.`, and the status line
    reports the undo. Make several quick moves and confirm only one PUT is in
    flight.
11. Groups panel states: the initial skeleton becomes rows; delete all groups
    for the empty state and use its CTA; reach 12 groups and confirm New group is
    disabled with the limit line.
12. Home: no `.home-more` or `.app-group-more` buttons exist; group heads show
    only name and count. Right-click, `Shift+F10`, and the `ContextMenu` key open
    the context menu; the native menu is suppressed inside `main.home`.
    Confirm focus returns to the card, the group's first card or head, the Apps
    heading for the page menu, and the first app after deleting the last group.
    Drag/drop, multi-select, `1`–`9`, and `Alt`+arrow moves still work.
13. Home footer: select a card; the selection message appears in the footer bar
    and the hint hides. Deselect the last card or press `Escape`; the status
    clears and the hint returns. There is exactly one status region and no
    second bottom bar.

### Pages, registry, and markup

- `/` lists every registry entry and links to each app page
- `GET /apps/html-render` renders for a signed-in user and redirects otherwise
- the home page and the renderer page both carry the CSP and load their own module

- the renderer page contains the sandbox attribute **without**
  `allow-same-origin`
- the renderer page has `lang="en"`, an iframe `title`, and a CSP header
- `/` and the app page redirect as specified in the API contract

### Error envelope

- an unknown `/api/nope` returns JSON `{ok: false}` with 404, not HTML
- a wrong method on `/api/settings` returns JSON, not HTML
- `/tool/` with an empty rel returns 404 JSON

## Running

```sh
python -m pytest tests/ -q
```

Static analysis is not configured for this project.
