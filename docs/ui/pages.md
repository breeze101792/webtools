# UI — pages, shell, and states

Tokens: `docs/ui/tokens.md`. Component markup: `docs/ui/components.md`.

The Settings subpages are specified in `docs/ui/settings-unified.md`; the
visual reference is `docs/design/settings-unified.html`. The earlier home-page
design (no visible management buttons; right-click / `Shift+F10` menu) remains in
`docs/ui/settings-redesign.md`. Where this page and those documents differ, the
specific design document wins.

## Shell

Every signed-in page renders `base.html` (document, status region, palette) and,
for app pages, `app_base.html` (header). An app template supplies only its
content and its module.

```
┌──────────────────────────────────────────────────────────────┐
│ ←  [icon] Page name                   [Ctrl K]   [user ▾]    │
├──────────────────────────────────────────────────────────────┤
│ app content                                                  │
└──────────────────────────────────────────────────────────────┘
  status line (only when there is something to say)
```

- Header height 52px, hairline bottom border.
- Left: back arrow to `/`, optional app icon, page name.
- Right: palette button, then a user menu showing the signed-in name.
  The menu holds one theme toggle that cycles Auto → Light → Dark, Settings,
  and Log out.
- The status line is `role="status"`, `aria-live="polite"`. It is hidden while
  empty and shows errors in `--danger`. On the home page it lives inside the
  unified footer below; the other pages keep the default bar.
- The palette is a `<dialog>` in the document flow of every page. On
  unauthenticated pages it stays closed and the palette buttons are absent.

## `/` — home

```
┌──────────────────────────────────────────────────────────────┐
│ webtools                              [Ctrl K] [shaowu ▾]    │
├──────────────────────────────────────────────────────────────┤
│ APPS                                                         │
│ DAILY                                       2                │
│ ┌──────────────────────────┐ ┌──────────────────────────┐    │
│ │ [icon] HTML Renderer  1  │ │ [icon] Scratchpad     2  │    │
│ │ List files, open one.    │ │ One autosaving note.     │    │
│ └──────────────────────────┘ └──────────────────────────┘    │
│ UNGROUPED                                   1                │
│ ┌──────────────────────────┐                                 │
│ │ [icon] Host Info      3  │                                 │
│ └──────────────────────────┘                                 │
├──────────────────────────────────────────────────────────────┤
│ ● ok · v0.2.0 · 3 apps   1–9 open · Ctrl+click selects ·     │
│                          drag to arrange                     │
└──────────────────────────────────────────────────────────────┘
```

- Sections render in display order: stored groups in array order, then the
  trailing Ungrouped section. Ungrouped order is stored too. With no groups the
  page is the flat grid: one section, no section head, no "Ungrouped" text.
- No layout is stored by default; the flat page is the fallback. Apps missing
  from a stored layout are appended to Ungrouped in registry order.
- Grid: `repeat(auto-fill, minmax(240px, 1fr))`, gap 12px.
- Card: icon, name, description, and a number badge for the first nine apps.
  Hover lifts the card 1px and adds a shadow. Reduced motion removes the lift.
- The grid starts directly; there is no `Apps` heading. Every group head shows
  only the group name and an app count. There is no visible `⋯`, New group,
  Rename, or Delete button. Full app and group management is on
  `/settings/apps`.
- Right-click a card, group head, or empty `main.home`, or press `Shift+F10` /
  ContextMenu, for the quick menu. Right-click does not change the selection.
  The card menu has Move to group, New group…, and Select/Deselect; the group
  menu has Rename, Move up/down, New group…, Manage groups (to
  `/settings/apps`), and Delete. Text
  fields keep the native menu.
- The menu is the accelerator; the same actions remain labelled on
  `/settings/apps`. Group delete has no confirmation dialog; its apps fall to
  the end of Ungrouped in order, and the status line says so.
- Pressing `1`–`9` outside an input opens that card. The digit is the current
  display index and is renumbered after every reorder.
- Footer: one bar with the health line, the live status/selection message, and
  the hint. While the status has text, the hint is hidden so the message never
  appears twice. The hint reads
  `Right-click or Shift+F10 for group actions · 1–9 open · Ctrl+click selects · drag to arrange`.
- With one app the grid still renders one card; with twenty it wraps. An empty
  registry is a code error, so there is no empty state.

### Selection

- Plain click on a card opens it. `Ctrl`/`Cmd`+click toggles one card and sets
  the anchor. `Shift`+click selects the range from the anchor to the clicked
  card when both are in the same section; otherwise it selects only the clicked
  card and resets the anchor.
- Clicking empty space in `main.home` or a group, or pressing `Escape`, clears
  the selection. Clicking a button or input never changes it.
- Selected cards use `.selected`: `--row-selected` background and `--accent`
  border. There is no `aria-selected` on a link; the status line announces
  keyboard changes.
- `Space` on a focused card toggles it and announces
  `<name> selected, N selected` or `<name> deselected, N selected`.

### Drag and drop

- Native HTML5 drag and drop, desktop pointer only. Touch drag is not supported;
  keyboard moves are the accessible path.
- Drag a card within a section, between groups, onto an empty group, and into or
  out of Ungrouped. A dragged card that is part of a multi-selection drags the
  whole selection in display order; an unselected card drags only itself.
- Drop index uses the pointer against card midpoints; no card means append.
  `.drop-before`, `.drop-after`, and `.drop-hover` show the target. A drop that
  produces the same layout sends no request.
- `Ctrl`/`Cmd`+click and `Shift`+click work during selection; the drag payload is
  carried under `application/x-webtools-apps`, and a drop without that type is
  ignored.

### Keyboard moves

- `Alt`+`Up`/`Down` moves the selection (or the focused card when nothing is
  selected) within its own section. Each contiguous run of selected cards moves
  one slot, so non-adjacent cards move independently and keep their order; a
  boundary is a no-op.
- `Alt`+`Left`/`Right` moves each selected card to the previous or next section
  relative to its own section, appended at the end. The first and last sections
  are boundaries and do nothing. When a card is focused or a selection exists,
  these keys are handled by the page and override browser history navigation.
- Focus stays on the moved card after a keyboard move. A boundary no-op still
  keeps focus and prevents the browser's history action.

## Command palette

- Opens with `Ctrl`/`Cmd`+`K` or the header button. Only on signed-in pages.
- First open fetches `/api/apps` and caches it for the page lifetime.
- Filters by name or description, case-insensitive.
- `↑`/`↓` move, `Enter` opens, `Esc` closes (native dialog).
- Empty result: "No apps match."
- The dialog has a backdrop. It is not reachable when signed out.

## `/settings/general` and `/settings/apps`

Two subpages under one shared shell: bar, then a two-tab subnav, then one 960px
column. `/settings` redirects to `/settings/general`; `/settings/groups`
redirects to `/settings/apps`. Full design: `docs/ui/settings-unified.md`;
mockup: `docs/design/settings-unified.html`.

```
│ ←  Settings                                  [Ctrl K]  [shaowu ▾] │
├──────────────────────────────────────────────────────────────────┤
│ [General]   Apps & groups                                        │
│                                                                  │
│ GENERAL                                                          │
│ Portal title ──────────────────────────────────────────────────── │
│ ┌──────────────────────────────────────────────────────────────┐ │
│ │ Top-bar title                                                │ │
│ │ [ Bench Tools                ] [Save title]   Title saved.   │ │
│ │ Shown in the top bar and in every page title.                │ │
│ └──────────────────────────────────────────────────────────────┘ │
│ Data ─────────────────────────────────────────────────────────── │
│ ┌──────────────────────────────────────────────────────────────┐ │
│ │ One JSON file holds every app's settings…                    │ │
│ │ [Export settings]  [Import settings]                         │ │
│ │ Import replaces all settings. There is no merge.             │ │
│ └──────────────────────────────────────────────────────────────┘ │
│ About ────────────────────────────────────────────────────────── │
│ ┌──────────────────────────────────────────────────────────────┐ │
│ │ Version 0.2.0   Apps 3   Data directory /…/data              │ │
│ └──────────────────────────────────────────────────────────────┘ │
├──────────────────────────────────────────────────────────────────┤
│ status line (only when there is something to say)                │
└──────────────────────────────────────────────────────────────────┘
```

```
│ ←  Settings                                  [Ctrl K]  [shaowu ▾] │
├──────────────────────────────────────────────────────────────────┤
│ General   [Apps & groups]                                        │
│                                                                  │
│ APPS & GROUPS ────────────────────────────── ● All changes saved  │
│ Groups organise the home page. Deleting a group moves its apps to │
│ Ungrouped — apps are never deleted. Changes save automatically.   │
│ ┌ GROUPS   3 of 12                                   [New group]┐ │
│ │ Daily            2 apps           ↑ ↓   Rename   Delete      │ │
│ │ Reference        1 app            ↑ ↓   Rename   Delete      │ │
│ │ Archive          0 apps           ↑ ↓   Rename   Delete      │ │
│ └──────────────────────────────────────────────────────────────┘ │
│ ┌ APPS ────────────────────────────────────────────────────────┐ │
│ │ DAILY                                                  2     │ │
│ │ HTML Renderer   Daily · List files, open one. ↑ ↓ [Daily ▾]  │ │
│ │ Scratchpad      Daily · One autosaving note.  ↑ ↓ [Daily ▾]  │ │
│ │ REFERENCE                                              1     │ │
│ │ Host Info       Reference · Read-only host facts.    [Ref ▾] │ │
│ │ ARCHIVE                                                0     │ │
│ │ UNGROUPED                                              0     │ │
│ └──────────────────────────────────────────────────────────────┘ │
├──────────────────────────────────────────────────────────────────┤
│ status line (only when there is something to say)                │
└──────────────────────────────────────────────────────────────────┘
```

- One `h1` (`Settings`) on both subpages. The shared subnav sits outside `main`,
  is labelled `Settings pages`, and has two links: `General` →
  `/settings/general`, `Apps & groups` → `/settings/apps`. The current tab has
  `aria-current="page"` and the active style.
- General has three `h2` sections: Portal title, Data, About. Apps & groups has
  one `h2`, two `h3` panels, and one `h4` per app section.
- Portal title: explicit save. The input is 1–40 characters, the helper and
  inline error are wired through `aria-describedby`, and `Save title` is
  disabled while pristine or saving. Enter submits; validation is inline.
- Apps & groups: one state container renders loading (static skeletons), one
  load-error alert with `Retry`, or the ready state. Ready stacks the Groups and
  Apps panels. The autosave chip sits in the section head, not the panel head; it
  is hidden during loading and load error and is not a live region.
- Groups: `n of 12`, `New group` (or the empty-state `Create a group`), rows with
  name, count, up/down, Rename, and Delete; inline rename with Enter/blur commit
  and Escape cancel; immediate delete that moves apps to Ungrouped; a limit line
  at 12.
- Apps: sections in layout order, each with an `h4` name and count, including
  empty groups and Ungrouped. Each row shows icon, name, current group,
  description, up/down inside its section, and a native group select containing
  every group plus Ungrouped. The select is disabled when there are no groups.
- Layout changes autosave through one optimistic, single-flight queue with
  rollback and canonical adoption. The chip reports saved/saving/error; the
  visually hidden announcer says `All changes saved.` after the queue drains;
  receipts and failures go to the global status line.
- Data: `Export settings` downloads `webtools-settings.json`; `Import settings`
  replaces the whole document with no merge. Both are neutral and report through
  the status line. Import reloads `/settings/general?imported=1`.
- About: version, app count, and the data directory in definition rows.
- `/settings` and `/settings/groups` are 302 redirects after the auth checks and
  never render HTML. The old hub summary, `Manage apps & groups →` link,
  `groups.html`, `settings.html`, and the `groups.js`/`settings/index.js` entries
  are removed.

## `/apps/html-render`

```
│ ← [icon] HTML Renderer                                 [Ctrl K] [Log out] │
├───┬─────────────────────────────┬──────────────────────────────────────────────┤
│ ▣ │ [/mnt/projects/webapp      ] │ adc/scope.html  [Full screen] [Copy] [New tab]│
│ ─ │ Nickname (optional)          │                                              │
│ D │ [Design tools  ] [ Add ]     │              sandboxed iframe                │
│ F │ SAVED FOLDERS                │                                              │
│ ◆ │ ┃Design tools         ✎ ⌫    │                                              │
│   │ │/mnt/…/docs/design          │                                              │
│   │  Firmware             ✎ ⌫    │                                              │
└───┴─────────────────────────────┴──────────────────────────────────────────────┘
  ▣ folder-manager toggle (open)   ─ separator
  D active edge tile (letter)   F inactive   ◆ inactive, built-in icon
  A tile's 16×16 close × badge shows only while its tile is hovered or focused.
  A tile drags to a new slot; Alt+↑/↓ moves the focused tile one slot.
```

The frame shows the first-visit default: the folder manager is open and the
file rail is absent. Only one rail is ever on screen, at every width. Each open
sidebar starts with the shared sidebar header (title + close button; not drawn
in the frames above). Pressing the manager toggle closes the manager to `none`;
pressing it again opens it. The header close button of either sidebar also
closes to `none` and moves focus to the manager toggle. The file rail has no
toggle of its own: it opens when a folder is chosen — a manager row or an edge
tile, or the add form, or `/`.

- Edge strip: 56px (`--handle-w`), `--surface`, hairline right border. One
  24×24 icon toggle — the folder manager — then a 20×1 `--border` separator and
  the open-folder tiles. The strip lives outside both rails so it survives
  closing them. `body[data-active-rail]` holds `manager`, `files`, or `none` and
  is the single source of truth; `#manager-toggle`'s `aria-expanded` matches it.
  A closed rail is `display: none`, so it leaves the layout, the tab order, and
  the accessibility tree. The choice is stored as `webtools:active-rail`; a
  missing or invalid value means `manager`, and the old
  `webtools:manager-hidden` / `webtools:rail-hidden` pair is migrated once and
  deleted (the file-only old state maps to `files`). Below 760px the open
  sidebar is an overlay drawer of `min(360px, calc(100vw - var(--handle-w)))`
  under the strip, over a `--scrim` button (`Close the sidebar`), and the pane
  keeps the full height; a stored choice boots closed, choosing a file closes
  the drawer without writing storage, and tapping the active tile closes an open
  file drawer. Spec: `docs/ui/html-render-rail.md` §Responsive, decision 27.
- Edge-strip folder tabs: the **one rendering of `state.tabs`** — there is no
  horizontal tab strip in the pane — stacked below the separator in stored `tabs`
  order (appended on open, reordered by drag or `Alt+↑`/`↓`),
  always visible in every rail state. One `div.edge-tab-wrap` slot (36×28) per
  folder holding two native buttons: a 28×28 `button.edge-tab` and a 16×16
  `button.edge-tab-close`. The tile shows the uppercased first letter of the
  nickname by default, or the saved folder's built-in icon from the thirty-two-id
  allowlist `code`, `chip`, `book`, `chart`, `doc`, `image`, `folder`, `star`,
  `terminal`, `gear`, `waveform`, `bug`, `home`, `clock`, `wrench`, `database`,
  `calendar`, `camera`, `cloud`, `flask`, `globe`, `key`, `layers`, `link`,
  `lock`, `mail`, `music`, `puzzle`, `rocket`, `search`, `shield`, `video`
  (22px `.edge-icon` stroke glyphs); `draggable="true"`,
  `aria-label="Show {name}"`, `title` = the
  nickname, `aria-keyshortcuts="Alt+ArrowUp Alt+ArrowDown Backspace Delete"`,
  `aria-current="true"` and
  `.is-active` on the active one (a solid `--accent` fill with an
  `--accent-fg` letter or glyph in every rail state, distinct from the manager
  row's `--row-selected` tint and 2px bar). Clicking a tile for another folder
  opens it — rescan, clear the filter and selection, save
  `{ root, tabs, last_tool: null }` — and switches the rail to `files`, keeping
  focus on the tile. Clicking the active tile while `files` is shown does
  nothing (no rescan, no filter clear, no close; below 760px a tap closes the
  open file drawer); while `manager` or `none` is shown it switches to
  `files` without a rescan. The close badge (a `--surface`
  disc with a 1px `--border` and a `Close {name}` label) sits at the slot's
  top-right corner and is shown only while the slot is hovered or holds focus; it
  overlaps the tile's right 8px and overhangs into the slot. `Backspace` or
  `Delete` on the focused tile closes the entry too. Closing removes the entry
  from `tabs` only, never from `folders`; closing the active entry activates the
  next entry down, else the one above; closing the last leaves no tabs, `root`
  null, the group and separator hidden, the pane empty, and no message. Focus
  after a close goes to the tile now at the closed index (next tile down), else
  the tile above, else `#manager-toggle`. No disabled or error state. The group
  is `role="group" aria-label="Open folders"`, scrolls vertically inside the
  strip with 4px padding for the focus rings, and is `hidden` with the separator
  when there are no tabs.
- Open-folder tile order: the tiles follow the stored `tabs` list and the user
  can reorder it. Drag a tile (its `draggable="true"`; never the close badge) to
  another slot: native HTML5 drag with the custom MIME type
  `application/x-webtools-tabs`, a 2px `--accent` insertion bar in the gap
  (`.edge-tab-wrap.drop-before` / `.drop-after`), the dragged slot at 50%
  opacity (`.drag-source`), the browser's own drag image and autoscroll in the
  scrolling group. `Alt+↑`/`↓` on a focused tile moves it one slot at every
  width. Both paths write `{ root, tabs }` (no `last_tool`, `folders` keeps its
  own order), show `Moved {name} to position {n} of {count}.` in the status
  line, and keep focus on the moved tile for a keyboard move; the active tile
  keeps its fill and `aria-current="true"` at the new position. A drop on the
  dragged tile or its gap, a move at an end, a cancelled drag (`Esc`), and a
  drop outside the group are no-ops with no write. A failed write restores the
  previous order and reports `Could not save the tab order. Try again.` in the
  status line. Click-to-open and the close badge are unchanged: a press without
  movement is still a click.
- Per-folder icon: saved as `folders[].icon` (allowlist id, or `null`/absent for
  the letter). Set only in the manager's edit form: a 24×24 preview tile beside
  the `Icon` label, then a `role="radiogroup"` grid of native radio tiles —
  `Letter ({letter})` first (the letter follows the nickname/path draft), then
  one 24px tile per allowlist id showing its 16px glyph, with the option name
  as the `sr-only` label text and the `title` (no visible name; the checked
  tile is a solid `--accent` fill). One tab stop, arrow keys move and check,
  4 columns at 180px with a 90px cap and vertical scroll. The add form is
  unchanged; a new folder uses the letter default. The saved row does not show
  the icon.
- Folder manager (the far-left sidebar): 280px default, resizable 180–520px,
  remembers `webtools:rail-width` — the same width, key, and resizer as the file
  rail. One inset add group (full-width mono path,
  `Nickname (optional)`, `Add`, a single inline error line) above the saved list,
  which fills the rail and scrolls. Rows show nickname over path; the name/path
  area is a native `button.folder-open` named `Open {name}` — clicking it (or
  `Enter`/`Space`) opens that folder as a workspace: adds its tile if absent,
  activates it, rescans, saves, switches to the file rail, and focuses the tile.
  A sibling pencil opens an inline editor for path, nickname, and icon
  (`Enter` saves, `Esc` cancels) and a sibling trash removes immediately; neither
  opens the folder. The open folder keeps a quiet `--row-selected` tint and 2px
  accent bar (its row hover is `--row-hover` on non-current rows only, never the
  tile's accent fill). Adding a folder opens it, switches to the file rail, and
  focuses its tile.
- File rail (the other sidebar): the same shared `.sidebar` box at the same
  280px default, resizable 180–520px, remembering `webtools:rail-width`. No
  folder selector and no folder path line. It opens with the shared sidebar
  header — the open workspace's name (the folder's nickname or path base, or
  `Files` when none is open) and a 24px close button (`Close the file list`),
  the same header as the manager's (`Folder manager` + `Close the folder
  manager`) — then a filter row — the
  filter input and a 24px reload icon button (`Reload the file list`) at its
  right — then a sort row with a sort select (`Name` / `Newest` /
  `Path`, remembered in `localStorage`), and rows as `name.html (dir)` with the
  directory in `--text-muted`. The reload button re-scans the open folder and
  refreshes the list; it keeps the filter, the sort, and the keyboard cursor,
  keeps the open file when it is still listed, and reports failures in the status
  line. It is disabled with no folder open or while restoring, and
  `aria-disabled` while a scan runs.
- Opening a folder: the add form, a manager row, a tile click, or the restore —
  each appends the folder's entry to `tabs` if absent and makes it active.
  A click on the already-shown folder's tile does nothing; double-clicking that
  tile closes the file rail.
  Choosing a folder never reorders the saved list. Adding a folder or clicking a
  manager row opens it, saves, switches to the file rail, and focuses its tile.
  Editing the open folder's path moves its tile with it; a nickname or icon edit
  updates the tile; deleting a folder drops its tile, and deleting the open
  folder clears the file list and the pane, keeps the manager open, and leaves
  any remaining tiles with none active.
- Pane header: relative path, Full screen, Copy path, New tab, Reload.
- Pane: sandboxed iframe, no `allow-same-origin`. The pane holds only the header
  and the iframe; there is no tab strip in it, at any width or in full screen.
- Full spec: `docs/ui/html-render-rail.md`; mockup:
  `docs/ui/html-render-rail.html` (19 frames: first-visit manager, manager row
  hover and focus, click row → file rail, file rail at 180px, active-tile click
  no-op, no folders, no folder open, close badge, close badge focus, icon
  picker, dark theme, two 360px drawer frames, icon picker at 280px, icon
  picker dark, reorder drag with the insertion marker, that in dark, the 360px
  row with a horizontal marker, and the 360px pane with the drawer closed after
  choosing a file).

States: first visit (manager default), no saved folders, restoring, folder being
edited, inline path and nickname errors, icon field on the letter default or on
an icon, manager row hover, focus, and click, no folder selected, scanning
skeletons, reload disabled with no folder open, list reloading, no HTML, no
match, no tabs (the group and separator hidden), one tab, many tabs overflowing
vertically in the edge group, tiles with no active one, active edge tile (letter
and icon), active tile click with `files` shown (no-op) and with manager shown
(switch), tile in the hover or focus close-badge state, a close moving focus
down, up, or to `#manager-toggle`, a tile being dragged (`.drag-source`) with
the insertion bar on a neighbour slot, a drop on the tile itself (no-op), a
keyboard move with the receipt in the status line, a reorder save failure that
restores the order, a tile whose folder fails to scan, a tile
whose folder is no longer saved (letter from the base name, no icon), tool error
in the status line, either rail closed, both rails closed, 360px strip row with
many tiles scrolling sideways and a shown close badge (and the horizontal
insertion bar), dark theme, session expiry
redirect.

## `/apps/scratchpad`

- Full-height monospace textarea, autosave after 700ms idle, `Ctrl`/`Cmd`+`S`
  saves immediately.
- Footer row: word/char count, save state, Save button.
- Saved text is rendered escaped into the textarea on load.

## `/apps/timezone`

```
│ ← [icon] Time Zones                           [Ctrl K] [shaowu ▾] │
├──────────────────────────────────────────────────────────────────┤
│ REFERENCE: New York · 09:12:44 · Mon 9 Mar 2026 · UTC-04:00      │
│ 2 cities                                          [x] 24-hour    │
│                                                                  │
│ CITIES ────────────────────────────── Add a city [ … ▾] ● Saved. │
│ ┌ New York  Now …  At meeting …  [Remove]                       │ │
│ │ London    Now …  At meeting …  [Set as reference] [Remove]     │ │
│ └──────────────────────────────────────────────────────────────┘ │
│ MEETING TIME                                                     │
│ Date in New York [ 2026-03-09 ] Time in New York [ 09:12 ] [Now] │
│ Meeting: Mon 9 Mar 2026, 09:12 in New York.                      │
│ Working hours in 2 of 2 cities.                                  │
│ TIMELINE                                                         │
│ [ sticky city column · 24 hourly columns, scrolls horizontally ] │
│ LEGEND                                                           │
└──────────────────────────────────────────────────────────────────┘
```

- One summary strip, then four sections: Cities, Meeting time, Timeline,
  Legend.
- The city list is one surface with a row per city: identity, Now, At meeting,
  and actions. The reference row is tinted and has a left accent bar. The add
  select is grouped by IANA area and disables zones already chosen; at 12 the
  select is disabled and the limit note appears.
- Meeting controls are date and time in the reference city plus Now. The summary
  line, working count, and gap/fold notice sit below them. With zero cities they
  are disabled and the empty state offers `Use my time zone`.
- The timeline is a real table with a sticky city column and a focusable scroll
  region. Its first column and 24 hourly columns start at local 00:00 in the
  reference city; the selected meeting hour carries `aria-current="time"`.
- The clock ticks every second only while visible and updates text nodes without
  rebuilding the list or timeline.
- Loading shows three skeleton rows; load error is one alert with Retry; save
  failures keep the previous state and report in the section-head chip.
- At 320px only the timeline region scrolls. City rows stack, and every target
  keeps a 44px hit area.

## `/apps/host-info`

- Header row: "This machine", Refresh.
- Definition list: hostname, platform, kernel, Python, cores, uptime, load,
  disk total/used/free.
- Unavailable values read `unavailable`.

## Keyboard summary

| Key | Where | Action |
| --- | --- | --- |
| `Ctrl`/`Cmd`+`K` | signed-in pages | open the palette |
| `1`–`9` | home | open the nth app in current display order |
| `Ctrl`/`Cmd`+click | home card | toggle selection |
| `Shift`+click | home card | select the range in one section |
| `Space` | home card | toggle selection |
| `Alt`+`↑`/`↓` | home | move selection within its section |
| `Alt`+`←`/`→` | home | move selection to the adjacent section |
| `Esc` | home | clear the selection |
| `Enter` | Settings title input | submit the title form |
| `Enter` / `Esc` | Settings group rename | commit / cancel the row rename |
| `Enter` / `Esc` | folder row edit | save / cancel the folder edit |
| `Enter` / `Space` | manager row name/path button | open that folder as a workspace, switch to the file rail, focus its tile |
| `↑`/`↓`, `Enter`, `Esc` | palette | navigate, open, close |
| `/` | renderer | open the file rail if it is closed, then focus the file filter |
| `↑`/`↓`, `Home`/`End`, `Enter`, `Space` | file list | move and open |
| `Tab` | edge folder tile | move from the tile to its close badge, then to the next tile (no unmodified arrow keys, no roving tabindex) |
| `Enter` / `Space` | edge folder tile | open that folder and switch to the file rail; on the active tile while `files` is shown, nothing; while `manager`/`none` is shown, switch to `files` without a rescan |
| `Alt`+`↑`/`↓` | focused edge folder tile | move that tile one position (vertical pair only, at every width); saves `{ root, tabs }`, keeps focus on the tile at its new position, shows `Moved {name} to position {n} of {count}.`; first tile `↑` / last tile `↓` is a no-op |
| `Backspace` / `Delete` | focused edge folder tile | close that entry; focus moves down to the next tile, else up, else `#manager-toggle` (the last entry closes to no folder) |
| `Enter` / `Space` | focused closed badge on a tile | close that entry; same focus rule |
| `Esc` | file filter | clear it |
| `Ctrl`/`Cmd`+`S` | scratchpad | save now |
| Arrow keys | timezone timeline region | scroll the timeline horizontally |
| `←`/`→` | `#rail-resizer` | resize the open sidebar |
| `Esc` | full screen | leave full screen |

## Responsive

- The renderer shows one sidebar at every width: the folder manager, the file
  rail, or neither. Below 760px the open sidebar is an overlay drawer under the
  56px strip — `min(360px, calc(100vw - var(--handle-w)))` wide, with the shared
  `--shadow`, a `--scrim` button (`#rail-scrim`, `Close the sidebar`) over the
  pane to its right, and the pane `inert` behind it. Neither `.sidebar` nor
  `#rail-scrim` is shown until `data-active-rail` names a rail; the resizer is
  hidden. The pane keeps the full height in every state. The first visit (no
  stored value) opens the folder manager at every width; above 760px the stored
  choice (`webtools:active-rail`) wins afterwards, while a narrow load with a
  stored choice boots the drawer closed and narrow interactions never write the
  key; choosing a file closes the drawer on probe success and focuses the tool
  iframe. The open-folder tiles are in the edge strip at every width: a 56px
  row with the manager toggle, the separator, and a sideways-scrolling slot row,
  with the tile's close badge still shown on hover or focus. The pane holds no
  tab strip. A reorder works in the row too: the insertion bar turns vertical
  (2×28px in the 8px slot gap), the drop index compares the pointer's x against
  the slot midpoint, and `Alt+↑`/`↓` still moves the focused tile — the
  horizontal pair is never bound, and touch drag is not supported (same as
  home).
- Time Zones stacks city rows below 760px and wraps actions below 420px. The
  timeline keeps its sticky first column; only its own region scrolls.
- Home grid drops to one column via `minmax` + available width.
- Palette width is `min(560px, 100vw - 32px)`.
- Settings: one 960px column per subpage; 16px page padding below 720px and
  32px at ≥720px. The two-tab subnav wraps at narrow widths. Group row actions
  wrap below 560px; app rows become one column with a full-width group select.
  No horizontal scroll at 320px.

## Accessibility

- One `h1` per page; app names in the header, section headings below.
- Landmarks: `header`, `main`, `aside`, `footer`, `nav`.
- Focus ring: 2px `--focus-ring` with 2px offset on every interactive element.
- Palette inputs and lists carry labels; file list is a `listbox` with roving
  `tabindex`.
- App and group row controls are native buttons and selects named with their
  target (`Move Scratchpad up`, `Group for Scratchpad`). No action depends on
  right-click. The HTML Renderer manager row's open button is named
  `Open {name}` beside sibling `Edit {name}` / `Remove {name}` buttons; the edge
  tile's active fill is paired with `aria-current="true"`.
- Pointer drag is never the only way to reorder the edge tiles: `Alt+↑`/`↓` on
  the focused tile does the same move, is advertised in the tile's
  `aria-keyshortcuts`, keeps focus on the moved tile, and reports the receipt in
  the status line. The active tile keeps `aria-current="true"` at its new
  position; a reorder never moves the active marker to another folder.
- The autosave chip is visual only. A visually hidden polite region announces
  `All changes saved.` after the queue drains; receipts and failures use the
  existing status region. Settings targets are at least 44×44px; visible boxes
  may be smaller.
- `prefers-reduced-motion` disables the card lift.
