# UI — pages, shell, and states

Tokens: `docs/ui/tokens.md`. Component markup: `docs/ui/components.md`.

The Settings hub and the `/settings/groups` **Apps & groups** page are specified
in `docs/ui/settings-redesign.md`. The visual reference is
`docs/design/settings-redesign.html`. Where this page and that document differ,
the redesign document wins. The home page has no visible app or group
management buttons, but keeps the right-click / `Shift+F10` quick menu.

## Shell

Every signed-in page renders `base.html` (document, status region, palette) and,
for app pages, `app_base.html` (header). An app template supplies only its
content and its module.

```
┌──────────────────────────────────────────────────────────────┐
│ ←  [icon] App name                    [Ctrl K]   [Log out]   │
├──────────────────────────────────────────────────────────────┤
│ app content                                                  │
└──────────────────────────────────────────────────────────────┘
  status line (only when there is something to say)
```

- Header height 52px, hairline bottom border.
- Left: back arrow to `/`, app icon, app name.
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
  `/settings/groups`.
- Right-click a card, group head, or empty `main.home`, or press `Shift+F10` /
  ContextMenu, for the quick menu. Right-click does not change the selection.
  The card menu has Move to group, New group…, and Select/Deselect; the group
  menu has Rename, Move up/down, New group…, Manage groups, and Delete. Text
  fields keep the native menu.
- The menu is the accelerator; the same actions remain labelled on
  `/settings/groups`. Group delete has no confirmation dialog; its apps fall to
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

## `/settings`

The Settings hub is four cards in a 960px, 2×2 grid. The bar keeps the back
link, palette, and user menu; there is one primary action per screen.

- Portal title card: label, one text input (1–40 characters), helper, inline
  error, and `Save title`. Saving updates every `[data-brand]` node and
  `document.title`.
- Apps & groups card: `{n} groups · {m} apps` (or `No groups yet`), an
  Ungrouped hint, and `Manage apps & groups →` to `/settings/groups`. Empty and
  12-group variants change the summary and hint; the link copy stays the same.
- Data card: one sentence, `Export settings`, and an `Import settings` file
  label. Export downloads `webtools-settings.json`. Import reads a file,
  validates client-side JSON, and posts it; the server validates the version and
  slugs. Import replaces the whole document; there is no merge.
- About card: version, app count, and data directory in an `info-grid`.
- Results appear in the status line.

## `/settings/groups` — Apps & groups

```
│ ←  Apps & groups                     [Ctrl K]  [shaowu ▾]   │
├─────────────────────────────────────────────────────────────┤
│ Groups organise the home page. Deleting a group moves its    │
│ apps to Ungrouped — apps are never deleted.                  │
│ ┌─────────────────────────────────────────────────────────┐ │
│ │ GROUPS   4 of 12   ● All changes saved       [New group]│ │
│ │ Daily          2 apps           ↑ ↓  Rename  Delete      │ │
│ │ Bench          2 apps           ↑ ↓  Rename  Delete      │ │
│ │ Reference      1 app            ↑ ↓  Rename  Delete      │ │
│ │ Archive        0 apps           ↑ ↓  Rename  Delete      │ │
│ └─────────────────────────────────────────────────────────┘ │
│ Ungrouped: 1 app · Changes save automatically.               │
│ ┌─────────────────────────────────────────────────────────┐ │
│ │ APPS                                                     │ │
│ │ DAILY                                        2           │ │
│ │ HTML Renderer   Daily          ↑ ↓  [Daily        ▾]    │ │
│ │ Scratchpad      Daily          ↑ ↓  [Daily        ▾]    │ │
│ │ UNGROUPED                                    1           │ │
│ │ Host Info       Ungrouped      ↑ ↓  [Ungrouped    ▾]    │ │
│ └─────────────────────────────────────────────────────────┘ │
└─────────────────────────────────────────────────────────────┘
  status line
```

- 760px page. The page title and heading are `Apps & groups`. The Groups panel
  head holds the title, `n of 12`, the autosave chip, and `New group`. Each
  row shows name, app count, up/down, Rename, and Delete.
- The Apps panel loads `GET /api/apps` in parallel with
  `GET /api/settings/portal`. Sections render in layout order: each group (name
  and count), then Ungrouped. Each app row shows name, current group, up/down
  inside its section, and a group `<select>` containing every group plus
  Ungrouped.
- Up/down swap the app with its neighbour in the current section and are
  disabled at the ends. Changing the select moves the app to the end of the
  chosen section. Focus stays on the moved app's control; at a boundary it moves
  to the group select, or the other move button when no groups exist.
- When there are no groups the select contains only Ungrouped and is disabled;
  every app still lists under Ungrouped. Empty groups still render their
  section.
- The Apps panel updates in place on rename and redraws when a group is created,
  deleted, or reordered.
- Both panels share one optimistic, single-flight autosave queue: render, PUT
  the whole layout, adopt the canonical response, roll back and report on
  failure. There is no Save button.
- Chip states: `All changes saved`, `Saving…`, `Could not save — change undone.`
  The chip is visual only; results go to the status line.
- Delete is immediate and never deletes an app; its apps move to the end of
  Ungrouped. Group reorder is up/down, disabled at the ends.
- States: loading (skeleton rows), load error (Retry), empty groups (folder icon
  and `Create a group`), empty registry, saving, save error, inline rename
  validation, and the 12-group limit (New group disabled plus a limit line).
- Names are trimmed, 1–40 characters, plain text, not `Ungrouped`, and unique
  case-insensitively. Errors show in the row; `aria-invalid` and
  `aria-describedby` point at them.

## `/apps/html-render`

```
│ ← [icon] HTML Renderer                        [Ctrl K] [Log out] │
├──┬───────────────────────┬───┬──────────────────────────────────┤
│▤ │ [~/projects/webapp] Add│   │ adc/scope.html  [Full screen]   │
│  │ FOLDERS                │   │                 [Copy] [New tab]│
│  │ …/docs/design      ×   │   │                 [Reload]        │
│  │ FILES (11)             │   │                                  │
│  │ search-panel.html …    │   │   selected tool in an iframe     │
└──┴───────────────────────┴───┴──────────────────────────────────┘
```

- Edge strip: 28px, document icon, toggles the rail; dims while collapsed.
- Rail: path form, saved folders (most recent first, full path in tooltip,
  active row highlighted, `×` removes), filter, `Files (n)`, rows as
  `name.html (dir)` with the directory in `--text-muted`.
- Resizer: 6px, drag 180–520px, arrow keys move 16px.
- Pane header: relative path, Full screen, Copy path, New tab, Reload.
- Pane: sandboxed iframe, no `allow-same-origin`.

States: no folder, restoring, scanning, no HTML, no match, scan error, tool
error in the status line, session expiry redirect.

## `/apps/scratchpad`

- Full-height monospace textarea, autosave after 700ms idle, `Ctrl`/`Cmd`+`S`
  saves immediately.
- Footer row: word/char count, save state, Save button.
- Saved text is rendered escaped into the textarea on load.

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
| `Enter` / `Esc` | apps & groups rename | commit / cancel the row rename |
| `↑`/`↓`, `Enter`, `Esc` | palette | navigate, open, close |
| `/` | renderer | focus the file filter |
| `↑`/`↓`, `Home`/`End`, `Enter`, `Space` | file list | move and open |
| `Esc` | file filter | clear it |
| `Ctrl`/`Cmd`+`S` | scratchpad | save now |
| `←`/`→` | resizer | resize the rail |
| `Esc` | full screen | leave full screen |

## Responsive

- Below 760px the renderer becomes rows: rail above pane, resizer hidden, edge
  strip horizontal.
- Home grid drops to one column via `minmax` + available width.
- Palette width is `min(560px, 100vw - 32px)`.
- Settings hub: 2×2 above 720px, one column when 320px cards do not fit, 16px
  page padding below 720px.
- Apps & groups page: the panel head wraps to two lines below 720px; group row
  actions and app rows wrap below 560px; the rename input and app group select
  are full width.

## Accessibility

- One `h1` per page; app names in the header, section headings below.
- Landmarks: `header`, `main`, `aside`, `footer`, `nav`.
- Focus ring: 2px `--focus-ring` with 2px offset on every interactive element.
- Palette inputs and lists carry labels; file list is a `listbox` with roving
  `tabindex`.
- App and group row controls are native buttons and selects named with their
  target (`Move Scratchpad up`, `Group for Scratchpad`). No action depends on
  right-click.
- The autosave chip is visual only; results and errors use the existing status
  region.
- `prefers-reduced-motion` disables the card lift.
