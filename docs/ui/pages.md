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
├──┬─────────────────────────────┬──────────────────────────────────────────────┤
│▣ │ FOLDER                     ⟳ │ adc/scope.html  [Full screen] [Copy] [New tab]│
│▤ │ [Design tools  ▾]           │                                              │
│  │ /mnt/…/docs/design          │                                              │
│  │ [Filter files…            ] │                                              │
│  │ FILES (12)         [Name ▾] │              sandboxed iframe                │
│  │ scope.html (adc)            │                                              │
│  │ index.html                  │                                              │
│  │ panel.html (ui)             │                                              │
└──┴─────────────────────────────┴──────────────────────────────────────────────┘
  ▣ folder-manager toggle (dimmed)   ▤ file-list toggle (open)
```

The frame shows the default: the file rail is open and the folder manager is
absent. Only one rail is ever on screen, at every width. Pressing the manager
toggle swaps the manager in for the file rail; pressing the open rail's own
toggle closes it and leaves the pane at full width.

- Edge strip: 28px, two 24×24 icon toggles stacked — the folder manager first,
  the file list second. `body[data-active-rail]` holds `manager`, `files`, or
  `none` and is the single source of truth; each toggle's `aria-expanded` matches
  it. A closed rail is `display: none`, so it leaves the layout, the tab order,
  and the accessibility tree. The choice is stored as
  `webtools:active-rail`; a missing or invalid value means `files`, and the old
  `webtools:manager-hidden` / `webtools:rail-hidden` pair is migrated once and
  deleted.
- Folder manager (the far-left sidebar): 280px default, resizable 180–520px,
  remembers `webtools:rail-width` — the same width, key, and resizer as the file
  rail. One inset add group (full-width mono path,
  `Nickname (optional)`, `Add`, a single inline error line) above the saved list,
  which fills the rail and scrolls. Rows show nickname over path and are **not**
  clickable; a pencil opens an inline editor for path and nickname (`Enter`
  saves, `Esc` cancels) and a trash removes immediately. The open folder keeps a
  2px accent bar. Adding a folder opens it, switches to the file rail, and
  focuses the selector.
- File rail (the other sidebar): the same shared `.sidebar` box at the same
  280px default, resizable 180–520px, remembering `webtools:rail-width`. A folder
  selector at the top — a header row with the visible `Folder` label and a 24px
  reload icon button (`Reload the file list`), a native `<select>` whose options
  are nicknames, full path on each option's `title` and on a muted mono line under
  the control — then the filter, a sort select (`Name` / `Newest` / `Path`,
  remembered in `localStorage`), `Files (n)`, and rows as `name.html (dir)` with
  the directory in `--text-muted`. The reload button re-scans the open folder and
  refreshes the list; it keeps the filter, the sort, and the keyboard cursor,
  keeps the open file when it is still listed, and reports failures in the status
  line. It is disabled with no folder open or while restoring, and
  `aria-disabled` while a scan runs.
- Selection happens in the selector only: choosing a folder scans and opens it
  without reordering the saved list. Adding a folder saves it, opens it, and
  switches to the file rail. Editing the open folder's path moves the selector
  with it. Deleting the open folder clears the selector, the file list, and the
  pane and keeps the manager open; deleting any other folder changes nothing
  else.
- Pane header: relative path, Full screen, Copy path, New tab, Reload.
- Pane: sandboxed iframe, no `allow-same-origin`.
- Full spec: `docs/ui/html-render-rail.md`; mockup:
  `docs/ui/html-render-rail.html`.

States: no saved folders, restoring, folder being edited, inline path and
nickname errors, selector disabled with no folders, no folder selected, scanning
skeletons, reload disabled with no folder open, list reloading, no HTML, no
match, tool error in the status line, either rail closed, both rails closed,
session expiry redirect.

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
| `↑`/`↓`, `Enter`, `Esc` | palette | navigate, open, close |
| `/` | renderer | open the file rail if it is closed, then focus the file filter |
| `↑`/`↓`, `Home`/`End`, `Enter`, `Space` | file list | move and open |
| `Esc` | file filter | clear it |
| `Ctrl`/`Cmd`+`S` | scratchpad | save now |
| Arrow keys | timezone timeline region | scroll the timeline horizontally |
| `←`/`→` | `#rail-resizer` | resize the open sidebar |
| `Esc` | full screen | leave full screen |

## Responsive

- The renderer shows one sidebar at every width: the folder manager, the file
  rail, or neither. Below 760px it becomes one column — strip, the open sidebar,
  pane. Both sidebars take the same stacked flex rules; the resizer is hidden,
  the open sidebar is full width and capped at 45% of the height, and closing it
  leaves the strip and a full-height pane. The first visit opens the file rail at
  every width; the stored choice (`webtools:active-rail`) wins afterwards.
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
  right-click.
- The autosave chip is visual only. A visually hidden polite region announces
  `All changes saved.` after the queue drains; receipts and failures use the
  existing status region. Settings targets are at least 44×44px; visible boxes
  may be smaller.
- `prefers-reduced-motion` disables the card lift.
