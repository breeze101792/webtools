# Frontend modules

Vanilla ES modules. No bundler, no CDN, no inline script (the CSP forbids it).
Shared behaviour lives in `static/js/api.js` and `static/js/shell.js`; each app
owns `static/js/apps/<slug>/`.

## Shared

| File | Responsibility |
| --- | --- |
| `static/js/api.js` | `request(method, url, body, options)`, `probe(url)`, `ApiError`. Same-origin credentials, unwraps `{ok,data}`, redirects to `/login` on 401 outside `/api/auth/`; `options` passes through to `fetch` |
| `static/js/shell.js` | Loaded by `base.html` on every page: status region, global error handlers, logout, command palette, `webtools:apps-reordered` listener |
| `static/js/home.js` | Home entry: hydration, selection, drag/drop wiring, keyboard moves, layout saves, health line, 1–9 shortcuts |
| `static/js/home/layout.js` | Pure layout helpers: clone, flatten, equals, group add/rename/delete/reorder, move selection, keyboard moves, id and name helpers |
| `static/js/home/render.js` | Hydrates the server DOM and rebuilds sections and cards with `createElement` + `textContent`; selection classes, running indexes, focus restore |
| `static/js/home/dnd.js` | Native desktop drag and drop: custom MIME payload, drop index, `.drop-*` markers |
| `static/js/settings/general.js` | General subpage entry: wires the title form and Data actions |
| `static/js/settings/apps.js` | Apps & groups subpage entry: wires the layout controller |
| `static/js/settings/title.js` | Portal title form: explicit save, validation, dirty/saved/error states |
| `static/js/settings/layout.js` | Apps & groups: parallel load of the layout and catalog, group and app editing, validation, optimistic autosave queue and chip |
| `static/js/settings/data.js` | Export and import, imported-flag handling, import exclusivity |
| `static/js/login.js`, `setup.js` | Form submit, inline error, redirect |
| `static/css/app.css` | Tokens and all components |

## Shell contract

`base.html` renders `<p id="status">`, the palette dialog, and loads
`shell.js`. `app_base.html` adds the app header with one `#logout-button`.
Therefore:

- An app template never renders a status region, a header, or a logout button.
- An app module never wires logout.
- An app module may import `{ setStatus }` from `../../shell.js` when it wants
  the shared status line; otherwise it writes its own in-page element.
- `shell.js` is evaluated once even when an app module imports it, because both
  refer to the same module instance.

The shell catches `error` and `unhandledrejection` and writes the status line.
An app script that throws therefore produces a message, not a dead page.

## Home layout

- `home.js` hydrates `{layout, catalog}` from the server-rendered `#app-sections`.
  DOM order is the source of truth on load; a flat page becomes
  `{groups: [], ungrouped: [slugs]}`.
- `home/layout.js` holds the pure mutations. Every helper returns a new layout;
  `equals` decides whether a change is a no-op. `moveSelection` uses
  extract-all-then-insert-at-slot semantics, so a multi-card drag keeps display
  order. `moveWithin` shifts each contiguous run of selected cards one slot per
  section, so non-adjacent cards move independently. `moveToAdjacent` appends
  selected cards to the neighbouring section.
- `home/render.js` rebuilds the sections. It never uses `innerHTML`. It assigns
  `data-index` 1..N across display order, adds or removes `.app-kbd` at the 9/10
  boundary, applies `.selected`, and restores focus by slug or group id.
- `home/dnd.js` uses native HTML5 drag and drop, desktop pointer only. The
  payload MIME is `application/x-webtools-apps` plus `text/plain`; a drop
  without the custom type is ignored. Dragover and drop are delegated from
  `#app-sections`, so section heads and empty grids are targets.
- Saving is optimistic with a single-flight queue. A layout PUT carries the whole
  layout. While one request is in flight, the newest pending layout replaces the
  older pending one. On success the server's canonical layout becomes
  `lastConfirmed`; on failure the UI rolls back to `lastConfirmed` and the status
  line reports the undo. `pagehide` sends a keepalive PUT when a layout is still
  pending, so a drop followed by opening an app is not lost.
- On every successful save, `home.js` and `settings/layout.js` dispatch
  `webtools:apps-reordered` with `{detail: {slugs}}`. `shell.js` listens, reorders
  its cached `/api/apps` array, and re-renders the palette if it is open. It does
  not refetch.

## Home quick menu

- `home.js` imports `home/menu.js` and owns the command handlers. Full app and
  group management is on `/settings/apps`; the menu is the quick accelerator.
- Home keeps hydration, selection, drag/drop, `Alt`+arrow keyboard moves, `1`–`9`
  shortcuts, the health line, and the optimistic single-flight save queue.
- `home/render.js` rebuilds sections and cards; group heads have no visible
  management button. Focus restore and `data-index` renumbering still work.
- `menu.js` handles right-click, `Shift+F10`/ContextMenu, the Move to group
  submenu, viewport clamping, outside dismissal, and focus return. The native
  menu is suppressed only inside `main.home`; text fields keep it.

## Settings subpages

- `settings_base.html` owns the shared Settings bar and the `settings-subnav`
  tab bar. `settings_general.html` and `settings_apps.html` extend it and supply
  one content block and one entry module each.
- `/settings` redirects to `/settings/general`; `/settings/groups` redirects to
  `/settings/apps`. The home page's **Manage groups** action uses
  `/settings/apps`.
- `settings/general.js` wires `title.js` and `data.js`. `title.js` owns the
  explicit title save; `data.js` owns export and import. Data actions disable
  while a title save is in flight, and import locks the title control. Import
  reloads `/settings/general?imported=1`.
- `settings/apps.js` wires `layout.js`. `layout.js` fetches
  `GET /api/settings/portal` and `GET /api/apps` in parallel on load, then
  renders one of loading, load-error, or ready into `#apps-groups-body`. `Retry`
  re-runs both fetches.
- The ready state renders two panels. The Groups panel lists groups with name,
  count, up/down, Rename, and Delete. The Apps panel renders sections in layout
  order: one `.apps-group` per group, then Ungrouped. Each `.app-row` has
  up/down buttons inside its section and a group `<select>` listing every group
  plus Ungrouped.
- `moveWithin` swaps an app with its neighbour; `moveSelection` moves it to the
  end of the chosen section. Focus restoration returns to the same control on
  failure, or to the Apps & groups heading when the target no longer exists.
- Mutations use the same optimistic single-flight queue as home. A successful
  PUT adopts the canonical layout as `confirmed`; it re-renders only when no
  newer layout is pending. A failed PUT restores `confirmed`, reports through
  the status line, and sets the chip to `error`. `pagehide` sends a keepalive
  PUT for pending work.
- Rename is in place: the name span becomes `.group-row-input`, `Enter` or blur
  commits, and `Escape` restores the name. Validation keeps the input open and
  writes the message to the row's `role="alert"` paragraph.
- The chip is visual only: `saved`, `saving`, `error`. The visually hidden
  `#layout-announcer` announces `All changes saved.` only when the queue drains.
  Results go to the shared status line. The page has no Save button for layout.
- Deleting a group moves its apps to the end of Ungrouped and never deletes an
  app. The 12-group limit is enforced in the client mirror and by the server.

## Palette

- Opens with `Ctrl`/`Cmd`+`K` or `[data-palette-open]`.
- Guarded by `body[data-auth="true"]`; unauthenticated pages have no palette
  button and the handler does nothing.
- Fetches `/api/apps` once, caches for the page lifetime.
- Filters by name or description; `↑`/`↓` move, `Enter` opens, `Esc` closes.

## Templates

```
base.html          document, status, palette, shell.js
app_base.html      extends base; app header; supplies app_content block
index.html         home
settings_base.html shared Settings shell
settings_general.html General subpage
settings_apps.html Apps & groups subpage
login.html         login
setup.html         setup
apps/<name>.html   extends app_base; content + module script only
partials/palette.html
```

## Time Zones modules

`static/js/apps/timezone/` splits the page by job:

| File | Responsibility |
| --- | --- |
| `time.js` | Pure time math: `Intl` wall clocks and offsets, DST gap/fold resolution, formatting, classification, timeline construction, browser zone/format detection |
| `state.js` | State shape, settings GET/PUT calls, canonical adoption, warning copy, reference and city-count helpers |
| `render.js` | DOM construction for the summary, city rows, meeting block, timeline, legend toggles, save chip, and tick updates |
| `index.js` | Wiring: load/retry, first-visit seeding, city mutations, format toggle, meeting inputs, Now, visibility-aware clock |

The clock tick updates only the summary clock and each row's Now block. It never
rebuilds the city list or timeline, so focus survives.

## HTML Renderer modules

`client.js` (endpoints, `toolUrl`), `state.js`, `ui.js` (pure render),
`index.js` (flow, keyboard, preflight). The split is for a complex UI, not a
requirement for every app.

## Rules

- No `innerHTML` for dynamic data.
- The iframe sandbox is fixed: allow scripts, forms, modals, popups, downloads.
  Never `allow-same-origin`.
- Only the app's own module goes in its `scripts` block; the shell loads itself.
- Errors go to the status line, never `alert()`.
- Static assets are referenced as `/static/...`; app JS imports the shared
  transport as `../../api.js`.

## Adding an app

Create `static/js/apps/<slug>/index.js`, add its one `<script type="module">` to
the app template's `scripts` block, and let `app_base.html` supply the chrome.
