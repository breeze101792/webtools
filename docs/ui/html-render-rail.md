# HTML Render rails — folder manager, folder selector, file browser

Reference mockup: `docs/ui/html-render-rail.html`.
The Folder manager row, Folder picker, and Edge strip examples in
`docs/ui/components.md` describe this markup. Tokens are in `docs/ui/tokens.md`;
this design adds no token, and both sidebars share the one that already exists,
`--rail-w`.

## Goal

Two rails with one job each, and **only one of them on screen at a time**:

- **Folder manager** (far left) — add, edit, and delete saved folders. Nothing
  else. It never selects a folder.
- **File rail** — a folder **selector** at the top, with a reload control on its
  label row, then the filter, the sort control, `Files (n)`, and the file list. No
  add form, no folder rows, no edit or delete controls.

Selection has exactly one control: the selector. A saved folder is managed in
one place and opened in another, so the two verbs never sit in the same row.

Setup and viewing never share the screen, so both asides are the same box at the
same width and occupy the same column. The open sidebar is one of three values —
`manager`, `files`, or `none` — and every viewport width obeys it. There is no
width at which both are visible.

## Decisions

1. **Two rails, one edge strip, one open at a time.** The 28px strip at the far
   left holds two 28×28 toggle buttons stacked vertically instead of one tall
   button. A handle inside a rail disappears with the rail, so the collapse
   control must live outside both rails — one strip is cheaper than two 28px
   strips (28px saved on every screen and 28px of height on mobile, where the
   strip turns horizontal). Top button controls the manager, second controls the
   rail; each sits before the rail it controls in reading order. Opening either
   rail closes the other.
2. **A toggle opens its rail; pressing it again closes that rail.** The toggle
   is a disclosure, not a two-option switch: `aria-expanded="true"` means the
   controlled rail is on screen, and pressing it flips that. Pressing the open
   rail's toggle therefore leaves neither rail open and the pane takes the whole
   width. Rejected: a no-op while the rail is open — the user would need two
   clicks (open the other rail, then close it) to reach the wide pane, and
   `aria-expanded` would describe a control that does nothing in one of its two
   states. Rejected: treating the pair as radio buttons — it removes the
   full-width pane, which is the point of a one-rail layout.
3. **The file rail is the default, and the last choice is stored.** First visit
   opens `files`: the file list is what the page is for. Rejected: a
   data-dependent first viewport (open the manager when no folders are saved) —
   it needs a swap after `restore()` resolves, so boot would flash and depend on
   request timing; the file rail's empty state already points at the manager.
   Rejected: a breakpoint-dependent default — the choice is now one value at
   every width. One key, `webtools:active-rail`, holds `manager`, `files`, or
   `none`; missing or unrecognised falls back to `files`, after one migration of
   the old pair. The legacy `webtools:manager-hidden` / `webtools:rail-hidden`
   pair is migrated once and then deleted — see Storage.
4. **A hidden rail is `display: none`, not merely off-canvas.** It leaves the
   layout, the tab order, and the accessibility tree together, so a keyboard or
   screen-reader user cannot land in a rail they cannot see. The cost is that
   rail-to-rail movement starts at the strip; that is one `Shift+Tab` and a
   press.
5. **The manager keeps the add group and the saved list**, unchanged in form.
   The add group moved out of the rail with the rows, which is the point: the
   rail is now a view, not a settings page.
6. **A row is not a button.** Rows lost their click-to-open behaviour when
   selection moved to the selector, so the row is static text plus two actions.
   A button that does nothing is worse than no button. The pencil still opens
   the inline editor and the trash still deletes; clicking the row itself does
   nothing and is not focusable.
7. **The selector is a native `<select>`.** At 180px a custom listbox or combo
   box needs its own popover, collision handling, roving tabindex, typeahead,
   and scroll-into-view — and the native control already has all of that,
   keyboard included. The trade-off is that a long nickname is clipped rather
   than ellipsised, so the open path is repeated on a muted line under the
   control. Rejected: a second copy of the folder rows (two lists to keep in
   sync, and the thing this redesign removes).
8. **Selection does not reorder the saved list.** Opening a folder from the
   selector must not move it to the top of the manager. Today `scan()` prepends
   the scanned folder to `folders`; the selector path skips that.
9. **Editing stays inline in the row.** Rejected: a popover has no room at
   180px (a 220px popover over a 180px sidebar covers the list it belongs to and
   needs collision handling); a dialog steals context and needs a focus trap.
   Inline edit is already the app's pattern for Settings group rename
   (`.group-row.is-renaming`: input in place, Enter commits, Escape cancels), so
   keyboard users get the same model in both places. Carried over unchanged.
10. **Duplicate paths are an error, not a silent rename.** Re-adding an existing
    path is never the right way to rename; the add form says so and names the
    existing entry. Carried over unchanged.
11. **Both sidebars are one component with one width.** Since only one is ever on
    screen, a second width, a second resizer, and a second storage key describe
    nothing the user can see at once. Both asides carry `.sidebar` plus their own
    variant class, both read `--rail-w`, one `#rail-resizer` sits after both and
    drives whichever is open, and one key holds the width. Rejected: keeping two
    widths — switching sidebars would resize the pane for no reason the user
    asked for, and the two sets of bounds would need separate rules for the same
    6px resizer.
12. **Reload is an icon on the Folder block, not a second text button.** The pane
    header's `Reload` re-requests the preview iframe; this one re-scans the open
    folder and refreshes the list. The two must not read as the same control, and
    two text labels reading `Reload` on one screen would. The rail's control is a
    24×24 icon button in the picker's header row, directly above the select it
    acts on: it touches `root`'s listing, so by the rail's own rule it belongs in
    the file rail, not in the manager. Rejected: a text button beside the pane's —
    a labelled `Reload` next to a differently-labelled `Reload` invites the wrong
    click; an icon with a name and a tooltip states its scope. The pane keeps its
    label unchanged.

## Layout

```text
main.layout  — 4 tracks; the open sidebar is one track, the shared resizer the next
├─ div.edge-strip                    28px, two toggles      always present
├─ aside.sidebar.folder-manager      180–520px, default 280 ┐ only in `manager`
├─ aside.sidebar.rail                180–520px, default 280 ┤ only in `files`
├─ div#rail-resizer.rail-resizer       6px                 ┘ hidden in `none`
└─ section.pane                      rest                  always present
```

```css
.layout {
  grid-template-columns:
    var(--handle-w)      /* edge strip */
    var(--rail-w)        /* whichever sidebar is open */
    var(--rail-grip)     /* the shared resizer */
    minmax(0, 1fr);      /* pane */
}

body[data-active-rail="none"] .layout {
  grid-template-columns: var(--handle-w) minmax(0, 1fr);
}

/* one framework: both asides are the same box */
.sidebar { display: flex; flex-direction: column; min-height: 0;
  padding: var(--space-3); gap: var(--space-2); background: var(--surface);
  border-right: 1px solid var(--border); }

/* the file rail ships open; the manager starts closed */
.folder-manager { display: none; }
#rail-resizer { display: block; }

body[data-active-rail="manager"] .folder-manager { display: flex; }
body[data-active-rail="none"] .rail,
body[data-active-rail="none"] #rail-resizer { display: none; }
```

- Markup: `class="sidebar folder-manager"` and `class="sidebar rail"`. The
  shared `.sidebar` class carries the whole box — flex column, padding, gap,
  surface, right hairline — and each variant carries only its own children. No
  property is declared twice for the two asides.
- `--rail-w` is the one width token for both: `280px` default, `180px` min,
  `520px` max. It sits in the layout block of `tokens.md`; there is no second
  width token. `--rail-grip` (6px) is the single resizer track.
- The default rules, with no attribute, are the `files` state. That is also what
  the template ships, so the first paint before the module runs is already
  right. A stored `manager` or `none` is repainted once by `boot` — at most one
  frame of the file rail, and only for a returning user who chose the other
  state.
- Grid auto-placement does the rest: `display: none` removes a sidebar and, in
  `none`, the resizer; the remaining items fill the four tracks in DOM order
  (strip, open sidebar, resizer, pane). No `grid-area`, no per-state `order`,
  and no empty track left behind.
- The hiding rules must come after the `.sidebar` block: `.sidebar` sets
  `display: flex`, so a later `.folder-manager { display: none }` wins on equal
  specificity and the manager is closed on first paint.
- One resizer serves both sidebars. `#rail-resizer` follows both asides in the
  DOM, is shown in `manager` and `files` alike, and is hidden in `none`. It is
  bound to whichever aside is on screen — they never coexist, so it resolves its
  target from the state, never from position:

```text
drag : const active = document.body.dataset.activeRail
       if (active === "none") return
       const rail = active === "manager" ? el("folder-manager") : el("tool-rail")
       applyWidth(event.clientX - rail.getBoundingClientRect().left)
```

At 1280px the split is the same in both states: 28 + 280 + 6 + **966px pane**. At
1024px the pane is 710px. Below 760px the layout stacks (see Responsive).

`files` — the file rail open, the manager absent:

```text
┌──┬──────────────────────────────┬───────────────────────────────────────────┐
│▣ │ FOLDER                     ⟳ │ adc/scope.html  [Full screen] [Copy] [New…]│
│▤ │ [Design tools  ▾]            │                                           │
│  │ /mnt/…/docs/design           │                                           │
│  │ [Filter files…             ] │                                           │
│  │ FILES (12)          [Name ▾] │            sandboxed iframe               │
│  │ scope.html (adc)             │                                           │
│  │ index.html                   │                                           │
└──┴──────────────────────────────┴───────────────────────────────────────────┘
  ▣ folder-manager toggle (dimmed)    ▤ file-list toggle (open)
```

`manager` — the folder manager open, the file rail absent:

```text
┌──┬──────────────────────────────┬───────────────────────────────────────────┐
│▣ │ [/mnt/projects/webapp      ] │ adc/scope.html  [Full screen] [Copy] [New…]│
│▤ │ Nickname (optional)          │                                           │
│  │ [Design tools  ] [ Add ]     │                                           │
│  │ SAVED FOLDERS                │                                           │
│  │ ┃Design tools         ✎ ⌫    │            sandboxed iframe               │
│  │ │/mnt/…/docs/design          │                                           │
│  │  Firmware             ✎ ⌫    │                                           │
└──┴──────────────────────────────┴───────────────────────────────────────────┘
  ▣ folder-manager toggle (open)      ▤ file-list toggle (dimmed)
```

## Widths and resizing

One width for both sidebars.

| Sidebar | Default | Min | Max | Stored width | Resizer | On screen in |
| --- | --- | --- | --- | --- | --- | --- |
| Folder manager | 280px | 180px | 520px | `webtools:rail-width` | `#rail-resizer` | `manager` |
| File rail | 280px | 180px | 520px | `webtools:rail-width` | `#rail-resizer` | `files` |

- One token, `--rail-w`, one storage key, `webtools:rail-width`, one resizer.
  Switching sidebars carries the width across: resizing the manager to 420px and
  then opening the file rail gives a 420px file rail. That is the point of the
  unified framework — one rail-shaped region, so one width describes it.
- Drag: `applyWidth(event.clientX - rail.getBoundingClientRect().left)`, where
  `rail` is the visible aside, resolved from `data-active-rail` (code in Layout).
  Keyboard: `←`/`→` move 16px. Both clamp, round, write `--rail-w` on `<html>`,
  and update `aria-valuenow`.
- One resizer, one helper: `wireResizer({ element, variable, key, min, max,
  fallback })`. Call it once, for `#rail-resizer`. Do not copy the drag code and
  do not add a second resizer element.
- A stored value below the minimum is ignored and the default is used; the
  maximum is clamped on apply. Same rule as today.
- 180px is the floor because below that the add group's nickname field drops
  under 80px and a file row's name loses a readable prefix. 520px is the ceiling
  because a file path and a two-line folder row stop needing more; past that the
  rail is empty space taken from the pane.

Inner widths, with 12px sidebar padding — the same in both sidebars:

| Sidebar | Inner | Add group inner | Nickname input | Add |
| --- | --- | --- | --- | --- |
| 180px (min) | 156px | 138px | ~81px | ~49px |
| 280px (default) | 256px | 238px | ~181px | ~49px |
| 520px (max) | 496px | 478px | ~421px | ~49px |

| Sidebar | Inner | Select | List row text |
| --- | --- | --- | --- |
| 180px (min) | 156px | 156px | 156px |
| 280px (default) | 256px | 256px | 256px |
| 520px (max) | 496px | 496px | 496px |

- At 180px the add group's nickname input is ~81px: `Nickname (optional)` never
  wraps because its label spans both columns, and Add keeps its label because the
  grid is `minmax(0, 1fr) auto`. Nicknames are short by design (`Firmware`,
  `Design tools`), so the floor stays usable; no horizontal scroll at any width.
- At 180px the select is 156px wide; a nickname longer than about 15 characters
  is clipped by the control. That is why `.folder-picker-path` exists.
- At 180px the picker's head row is 140px inside the block's 8px padding: the
  `Folder` label (about 40px), an 8px gap, and the 24px reload button fit on one
  line with room to spare. The row is 24px tall — the button's height — so the
  control adds no height to the block at any width.
- Only the open sidebar's width is in the layout, and the pane absorbs the
  difference. There is no second width to restore, so switching sidebars is a
  swap of contents at a fixed width, with no jump in the pane.
- Below 760px the width drops out; the open sidebar is full width and the
  resizer is hidden. The stored width applies again above the breakpoint.

## Collapse controls

```html
<div class="edge-strip">
  <button type="button" id="manager-toggle" class="edge-toggle"
          aria-controls="folder-manager" aria-expanded="false"
          aria-label="Toggle the folder manager" title="Show the folder manager">
    <svg class="edge-icon" viewBox="0 0 16 16" width="16" height="16"
         aria-hidden="true" focusable="false">…</svg>
  </button>
  <button type="button" id="rail-toggle" class="edge-toggle"
          aria-controls="tool-rail" aria-expanded="true"
          aria-label="Toggle the file list" title="Hide the file list">
    <svg class="edge-icon" viewBox="0 0 16 16" width="16" height="16"
         aria-hidden="true" focusable="false">…</svg>
  </button>
</div>
```

```css
.edge-strip { display: flex; flex-direction: column; align-items: center;
  gap: var(--space-1); width: var(--handle-w); padding: var(--space-2) 0;
  background: var(--surface); border-right: 1px solid var(--border); }
.edge-toggle { display: flex; align-items: center; justify-content: center;
  width: 24px; height: 24px; padding: 0; border: 0;
  border-radius: var(--radius-sm); background: transparent;
  color: var(--text-muted); }
.edge-toggle:hover { color: var(--text); background: var(--row-hover); }
.edge-toggle[aria-expanded="false"] .edge-icon { opacity: 0.55; }
.edge-icon { width: 16px; height: 16px; fill: none; stroke: currentColor;
  stroke-width: 1.4; stroke-linecap: round; stroke-linejoin: round; }
```

- The template ships the default state in its attributes: manager
  `aria-expanded="false"` with `Show the folder manager`, rail
  `aria-expanded="true"` with `Hide the file list`. That matches the stylesheet
  default, so the page is correct before the module runs.
- Order in the DOM is manager, then rail. Reading order and tab order therefore
  go left to right across the screen.
- The dimmed icon uses `[aria-expanded="false"]`, not the body attribute: one
  visual source of truth per button, and it works before JS runs.

### Rail state

`body[data-active-rail="manager" | "files" | "none"]` is the single source of
truth. `boot` sets it once and every later change goes through
`applyActiveRail`. No combination of this attribute shows both rails, and no
other rule hides or shows a rail.

| Value | Open rail | `#manager-toggle` | `#rail-toggle` |
| --- | --- | --- | --- |
| `files` (default) | file rail | `aria-expanded="false"`, `Show the folder manager` | `aria-expanded="true"`, `Hide the file list` |
| `manager` | folder manager | `true`, `Hide the folder manager` | `false`, `Show the file list` |
| `none` | neither | `false`, `Show the folder manager` | `false`, `Show the file list` |

- Both toggles dim in `none`; exactly one is bright in the other two states.
- A closed rail is `display: none`. It is not in the layout, not in the tab
  order, and not in the accessibility tree. The one resizer is hidden with it in
  `none` and stays beside whichever aside is open in the other two states.
- `applyActiveRail` does not touch the width: `--rail-w` and
  `webtools:rail-width` are unchanged by a switch, because both sidebars read the
  same value. The resizer's `aria-valuemin` / `aria-valuemax` / `aria-valuenow`
  stay `180` / `520` / the current width in every state.
- The two click handlers are the only writers:

```text
#manager-toggle : name = body.dataset.activeRail === "manager" ? "none" : "manager"
#rail-toggle    : name = body.dataset.activeRail === "files"   ? "none" : "files"
applyActiveRail(name)
```

```js
function applyActiveRail(name, options = {}) {
  const open = ACTIVE_RAILS.includes(name) ? name : DEFAULT_ACTIVE_RAIL;
  document.body.dataset.activeRail = open;
  const managerToggle = el("manager-toggle");
  const railToggle = el("rail-toggle");
  managerToggle.setAttribute("aria-expanded", String(open === "manager"));
  managerToggle.title = open === "manager"
    ? "Hide the folder manager" : "Show the folder manager";
  railToggle.setAttribute("aria-expanded", String(open === "files"));
  railToggle.title = open === "files" ? "Hide the file list" : "Show the file list";
  if (options.persist !== false) {
    storeActiveRail(open);
  }
}
```

- No focus call in `applyActiveRail`. The pressed toggle keeps focus because it
  never leaves the layout; opening a rail does not move focus into it. The one
  exception is the add-succeeded path, where the form that had focus is hidden
  in the same step — see Folder manager.
- Nothing else in the app sets this attribute: not the resizers, not a
  breakpoint listener, not `renderAll`. `boot` calls it once, the two handlers
  call it on each press, and the add path calls it once.

### Storage

One key, `webtools:active-rail`:

| Stored value | Meaning |
| --- | --- |
| `"manager"` | the folder manager is open |
| `"files"` | the file rail is open |
| `"none"` | neither rail is open |
| missing, empty, or any other string | treat as `"files"` |

```js
const ACTIVE_RAIL_KEY = "webtools:active-rail";
const ACTIVE_RAILS = ["manager", "files", "none"];
const DEFAULT_ACTIVE_RAIL = "files";
const LEGACY_RAIL_KEYS = ["webtools:manager-hidden", "webtools:rail-hidden"];
```

- Legacy values are migrated once, then deleted. The old pair of booleans has
  four combinations and each maps to exactly one value:

| `webtools:manager-hidden` | `webtools:rail-hidden` | Old view | Migrated to |
| --- | --- | --- | --- |
| unset | unset | never chosen | `files` |
| `"0"` | `"0"` | both open | `files` |
| `"0"` | `"1"` | manager only | `manager` |
| `"1"` | `"0"` | file rail only | `files` |
| `"1"` | `"1"` | neither | `none` |
| unset | `"1"` | manager only | `manager` |
| `"1"` | unset | file rail only | `files` |

"Both open" migrates to `files` because that is the new default and the rail a
returning user is more likely to want; the manager is one press away. The two
"unset" rows are read as `"0"` (open), which is the old desktop default; the old
code made the manager's unset value depend on the viewport, and that distinction
is dropped on purpose — the choice is now one value at every width.

```js
function resolveActiveRail() {
  try {
    const stored = window.localStorage.getItem(ACTIVE_RAIL_KEY);
    if (ACTIVE_RAILS.includes(stored)) {
      return stored;
    }
    const managerHidden = window.localStorage.getItem(LEGACY_RAIL_KEYS[0]);
    const railHidden = window.localStorage.getItem(LEGACY_RAIL_KEYS[1]);
    if (managerHidden === null && railHidden === null) {
      return DEFAULT_ACTIVE_RAIL;
    }
    const managerOpen = managerHidden !== "1";
    const railOpen = railHidden !== "1";
    if (managerOpen && !railOpen) {
      return "manager";
    }
    if (!managerOpen && !railOpen) {
      return "none";
    }
    return "files";
  } catch (error) {
    return DEFAULT_ACTIVE_RAIL;
  }
}
```

```js
function storeActiveRail(name) {
  try {
    window.localStorage.setItem(ACTIVE_RAIL_KEY, name);
  } catch (error) {
    // Storage is optional; the choice still applies for this page.
  }
}

function removeLegacyRailKeys() {
  try {
    for (const key of LEGACY_RAIL_KEYS) {
      window.localStorage.removeItem(key);
    }
  } catch (error) {
    // Storage is optional; a leftover key is inert once the new one exists.
  }
}
```

- `boot` resolves, applies with `{ persist: false }`, then writes the resolved
  value and deletes both legacy keys. That write is what makes the migration
  one-shot and repairs an invalid stored value; it also means every browser has
  a stored choice after the first load, and no later default can move under the
  user.
- Every storage call is wrapped in `try/catch` and a failure is silent: a
  blocked `localStorage` must not stop the toggle from working for this page.
- The stored value is never derived from the viewport. Resizing writes nothing.

## Folder manager

```
aside#folder-manager.sidebar.folder-manager  aria-label="Folder manager"
├─ form.folder-add          path, nickname + Add, one error line
└─ section.saved
   ├─ h2.rail-heading       "Saved folders"
   ├─ ul#folder-list.folder-list   li.folder-item × n
   └─ p#folder-empty.rail-empty
```

```css
/* box geometry comes from .sidebar — only the manager's own children here */
.folder-manager .saved { flex: 1 1 auto; min-height: 0; overflow-y: auto;
  padding-bottom: var(--space-2); }
```

- `.folder-manager` alone adds no properties: the shared `.sidebar` class owns
  the box, so the two sidebars cannot drift apart in padding, gap, or border.
- The saved list fills the rail instead of capping at 45%: with the add group
  above it and nothing below, the list is the manager's whole body. Fifty
  folders scroll; the add group stays pinned above the scroll container.
- The bottom hairline under `.saved` is removed — there is no section below it.
- The heading reads `Saved folders`, not `Folders`: the selector's label is
  `Folder`, and the two must not read as the same thing.

### Add group

Carried over from the previous design; only the rail it lives in changed.

```html
<form class="folder-add" id="folder-form" autocomplete="off" aria-label="Add a folder"
      data-max-folders="50" data-max-name-len="40">
  <div class="field-path">
    <label class="sr-only" for="folder-input">Folder path</label>
    <input id="folder-input" name="path" type="text" list="root-list"
           placeholder="~/projects/webapp" spellcheck="false">
    <datalist id="root-list"></datalist>
  </div>
  <label class="field-label" for="folder-name-input">Nickname
    <span class="field-optional">(optional)</span></label>
  <input id="folder-name-input" name="nickname" type="text"
         placeholder="e.g. Design tools">
  <button type="submit" id="scan-button">Add</button>
  <p class="folder-add-error" id="folder-add-error" role="alert" hidden></p>
</form>
```

```css
.folder-add { flex: 0 0 auto; display: grid;
  grid-template-columns: minmax(0, 1fr) auto; gap: var(--space-2);
  padding: var(--space-2); background: var(--surface-2);
  border: 1px solid var(--border); border-radius: var(--radius-md); }
.folder-add .field-path,
.folder-add .field-label,
.folder-add .folder-add-error { grid-column: 1 / -1; }
.folder-add input { min-width: 0; width: 100%; }
.folder-add #folder-input { font-family: var(--font-mono); }
.folder-add-error { margin: 0; color: var(--danger);
  font-size: var(--text-sm); overflow-wrap: anywhere; }
.folder-add input[aria-invalid="true"] { border-color: var(--danger); }
```

- The path input is mono and full width; the existing `input` base gives the
  height, border, radius, and `--text-sm` size, and matches the button height.
- `Add` is neutral, not `.primary`: the saved list is the manager's subject, and
  an accent button here would compete with `Save` inside an open editor. Only
  one accent button is visible in the manager at a time.
- While `state.restoring` is true both inputs and the button are `disabled`.
  While a scan is running only the button is disabled; its label stays `Add`.
- Submitting `Add` cancels an open row edit before scanning.
- At `MAX_SAVED_FOLDERS` (50) the button is disabled and the error line reads
  `You can save up to 50 folders.`
- Success keeps the resolved path in the path input, clears the nickname input,
  and leaves the new folder **open**: `state.root` becomes the new folder. It
  also **switches the page to the file rail** and focuses `#folder-select`,
  falling back to `#rail-toggle` if that select is disabled:

```text
add succeeded : applyActiveRail("files")
                focusVisible([el("folder-select"), el("rail-toggle")])
```

- The switch is the point of the form: a folder is added in order to browse it,
  and leaving the manager open would hide the result of the action behind a
  second press. Focus has to move because `Add` is `display: none` in the same
  step, and the selector is the control that now states which folder is open,
  so a screen reader announces the folder on arrival. Adding a second folder is
  two presses away: the manager toggle, then Add.
- A failed add does **not** switch: the manager stays open, the message is on the
  inline error line, and focus goes to the offending field.
- The `.rail .folder-add` descendant selector is replaced by
  `.folder-manager .folder-add`; the old selector must not be left behind, or
  the manager's form inherits two competing rule sets.
- An open row edit is **not** cancelled by a switch away: `applyActiveRail`
  touches neither `state.editing` nor the draft. The form is still rendered when
  the manager comes back, with the typed text intact. Switching back does not
  focus it; the toggle keeps focus and `Tab` reaches the form.

### Saved folder row

```html
<li class="folder-item is-current" data-path="/mnt/projects/webapp/docs/design">
  <div class="folder-info" title="/mnt/projects/webapp/docs/design">
    <span class="folder-name">Design tools</span>
    <span class="folder-path">/mnt/projects/webapp/docs/design</span>
  </div>
  <div class="folder-actions">
    <button type="button" class="folder-edit" data-path="…" aria-label="Edit Design tools">
      <svg class="folder-icon" viewBox="0 0 16 16" width="14" height="14"
           aria-hidden="true" focusable="false">…</svg>
    </button>
    <button type="button" class="folder-remove" data-path="…" aria-label="Remove Design tools">
      <svg class="folder-icon" viewBox="0 0 16 16" width="14" height="14"
           aria-hidden="true" focusable="false">…</svg>
    </button>
  </div>
</li>
```

```css
.folder-item { display: grid; grid-template-columns: minmax(0, 1fr) auto;
  align-items: center; gap: var(--space-1); border-radius: var(--radius-sm); }
.folder-list { display: flex; flex-direction: column; gap: var(--space-1); }

.folder-info { display: flex; flex-direction: column; min-width: 0;
  padding: var(--space-1) var(--space-2); }
.folder-item.is-current .folder-info { background: var(--row-selected);
  border-radius: var(--radius-sm); box-shadow: inset 2px 0 0 var(--accent); }
.folder-item.is-editing.is-current { box-shadow: inset 2px 0 0 var(--accent); }
.folder-name { overflow: hidden; font-size: var(--text-sm);
  font-weight: var(--weight-medium); text-overflow: ellipsis; white-space: nowrap; }
.folder-path { overflow: hidden; color: var(--text-muted);
  font-family: var(--font-mono); font-size: var(--text-sm);
  text-overflow: ellipsis; white-space: nowrap; }

.folder-actions { display: flex; flex: 0 0 auto; gap: var(--space-1); }
.folder-edit, .folder-remove, .folder-reload { display: inline-flex;
  align-items: center; justify-content: center; width: 24px; height: 24px;
  padding: 0; border: 0; border-radius: var(--radius-sm); background: transparent;
  color: var(--text-muted); line-height: 1; }
.folder-edit:hover, .folder-remove:hover, .folder-reload:hover {
  background: var(--row-hover); color: var(--text); }
.folder-remove:hover { color: var(--danger); }
.folder-icon { width: 14px; height: 14px; fill: none; stroke: currentColor;
  stroke-width: 1.5; stroke-linecap: round; stroke-linejoin: round; }
```

- `.folder-row` is retired. The row is a `div`, not a `button`: it has no
  action, so it is not in the tab order, is not focusable, and has no
  `aria-current`.
- The accent bar and the tint both sit on `.folder-info`, not on the `li`: an
  inset shadow on the `li` paints under the child's background and disappears.
  The current code has that bug — `aria-current` tints the row button and hides
  the bar it is supposed to carry. The editing row has no `.folder-info` (its
  child is the transparent form), so `.folder-item.is-editing.is-current` keeps
  the shadow on the `li`. Do not reintroduce the `li`-level rule for static rows.
- `is-current` is decorative: the accessible statement of which folder is open
  is the selector's own value. Both the bar and the tint come from the same
  `root === path` test.
- No hover background on `.folder-info`: the row is not interactive, and a hover
  tint would promise a click that does not exist. Only the two action buttons
  hover.
- The pencil is a 24×24 borderless icon button, the same geometry the remove
  control already uses. Remove's glyph is a 14px trash icon; both keep their
  `aria-label` (`Edit {name}`, `Remove {name}`).
- One rule styles all three icon actions — pencil, trash, reload — so their box,
  hover, and 14px stroke glyph cannot drift apart. `.folder-reload` adds only the
  dim state in Folder selector.
- Delete is immediate, as today, with no confirmation. It is hidden while the
  row is being edited so Save and a destructive action never sit side by side;
  Cancel brings it back.
- Hover on either action changes the icon to `--text`; remove changes it to
  `--danger`. Both keep the shared focus ring.

### Edit form

Carried over unchanged apart from the wider rail it now sits in.

```html
<li class="folder-item is-editing is-current" data-path="…">
  <form class="folder-edit-form" novalidate>
    <label class="field-label" for="folder-edit-path">Folder path</label>
    <input class="folder-edit-input folder-edit-path" id="folder-edit-path"
           name="path" type="text" list="root-list" spellcheck="false"
           value="/mnt/projects/webapp/docs/design">
    <label class="field-label" for="folder-edit-name">Nickname
      <span class="field-optional">(optional)</span></label>
    <input class="folder-edit-input" id="folder-edit-name" name="nickname"
           type="text" value="Design tools">
    <p class="folder-edit-error" id="folder-edit-error" role="alert" hidden></p>
    <div class="folder-edit-actions">
      <button type="submit" class="primary">Save</button>
      <button type="button" class="ghost folder-edit-cancel">Cancel</button>
    </div>
  </form>
</li>
```

```css
.folder-item.is-editing { display: block; background: var(--surface-2); }
.folder-item.is-editing.is-current { background: var(--row-selected); }
.folder-edit-form { display: flex; flex-direction: column;
  gap: var(--space-1); padding: var(--space-2); }
.folder-edit-form .field-label { margin-top: var(--space-1); }
.folder-edit-input { width: 100%; }
.folder-edit-path { font-family: var(--font-mono); }
.folder-edit-input[aria-invalid="true"] { border-color: var(--danger); }
.folder-edit-error { margin: 0; color: var(--danger);
  font-size: var(--text-sm); overflow-wrap: anywhere; }
.folder-edit-actions { display: flex; gap: var(--space-2); margin-top: var(--space-1); }
```

- Only one row edits at a time (`state.editing` holds its path). The edit form
  is the only child of the `li`; the text and actions are removed while it is
  open, so there are no nested buttons and no hidden delete target.
- `Save` is the manager's single `.primary`; `Cancel` is neutral.
- Enter in either input submits natively; the submit handler validates and
  commits. Escape cancels.
- `aria-invalid="true"` and `aria-describedby="folder-edit-error"` are set on
  the offending input when the message appears, and removed when it clears.
- The nickname may be left empty; the saved name becomes the folder's base name
  (`folderName(path)`), the same rule the backend applies. The input's
  placeholder is that base name, so the result is visible before saving.
- The form is 156px wide at the 180px minimum, 256 at 280, 496 at 520.

## Rail

```
aside#tool-rail.sidebar.rail  aria-label="Files"
├─ div.folder-picker        div.folder-picker-head (label + #reload-files),
│                           select, muted path line
├─ input#filter-input.filter
├─ div.rail-heading-row     "Files (n)" + select#sort-select
├─ ul#tool-list.tool-list   role="listbox"
├─ p#rail-empty.rail-empty
└─ p#rail-footer.rail-footer
```

```css
/* box geometry comes from .sidebar — only the rail's own children here */
.tool-list { flex: 1 1 auto; min-height: 0; overflow-y: auto;
  list-style: none; margin: 0; padding: 0; }
.tool-list:empty { display: none; }
```

- `.rail` alone adds no properties: the shared `.sidebar` class owns the box.
- `.tool-list:empty { display: none }` is new: without it the empty list keeps
  its `flex: 1 1 auto` share and `#rail-empty` is pushed to the bottom of the
  rail. With it, the message sits directly under the sort row, where it reads as
  a result, not a footer.
- The rail no longer contains an add form, folder rows, or any edit/delete
  control. If a control here touches `folders` rather than `root`, it is in the
  wrong rail.
- `#rail-footer` (`Showing the first n files.`) stays last, below the list.

## Folder selector

```html
<div class="folder-picker">
  <div class="folder-picker-head">
    <label class="field-label" for="folder-select">Folder</label>
    <button type="button" id="reload-files" class="folder-reload"
            aria-label="Reload the file list" title="Reload the file list">
      <svg class="folder-icon" viewBox="0 0 16 16" width="14" height="14"
           aria-hidden="true" focusable="false">
        <path d="M2.5 8A5.5 5.5 0 0 1 12.3 4.5"/>
        <path d="M9.6 2.4 12.4 4.4 10.4 7.2"/>
      </svg>
    </button>
  </div>
  <select id="folder-select" class="folder-select" title="/mnt/projects/webapp/docs/design">
    <option value="">Choose a folder…</option>
    <option value="/mnt/projects/webapp/docs/design" selected
            title="/mnt/projects/webapp/docs/design">Design tools</option>
    <option value="/mnt/projects/webapp/firmware"
            title="/mnt/projects/webapp/firmware">Firmware</option>
  </select>
  <p class="folder-picker-path" title="/mnt/projects/webapp/docs/design">
    /mnt/projects/webapp/docs/design</p>
</div>
```

```css
.folder-picker { flex: 0 0 auto; display: flex; flex-direction: column;
  gap: var(--space-1); padding: var(--space-2); background: var(--surface-2);
  border: 1px solid var(--border); border-radius: var(--radius-md); }
.folder-picker-head { display: flex; align-items: center;
  justify-content: space-between; gap: var(--space-2); }
.folder-reload[aria-disabled="true"] { opacity: 0.5; cursor: default; }
.folder-reload:disabled:hover,
.folder-reload[aria-disabled="true"]:hover { background: transparent;
  color: var(--text-muted); }
.folder-select { width: 100%; min-width: 0; padding: var(--space-1) var(--space-2);
  background: var(--bg); border: 1px solid var(--border);
  border-radius: var(--radius-sm); color: var(--text);
  font-family: inherit; font-size: var(--text-sm); }
.folder-select:focus-visible { outline: 2px solid var(--focus-ring);
  outline-offset: 2px; }
.folder-picker-path { margin: 0; overflow: hidden; color: var(--text-muted);
  font-family: var(--font-mono); font-size: var(--text-sm);
  text-overflow: ellipsis; white-space: nowrap; }
```

- `app.css` has no base `select` rule — `input, button, a.ghost` share the base
  typography and `.sort-select` styles only itself. `.folder-select` therefore
  carries its own border, background, radius, and padding; without them the
  control renders as the browser default and looks nothing like the rail.
- The block mirrors `.folder-add` (same surface, border, radius, padding, 4px
  gap) so each rail opens with the same shape at the top.
- The visible label is `Folder` (`.field-label`, 12.5px muted). No `sr-only`
  label here: at the top of a rail a visible label is the cheaper orientation
  cue.
- Option text is the **nickname only**. The full path is on each option's
  `title`, on the select's `title`, and live on the muted line underneath. The
  line is hidden when no folder is open.
- The select is `width: 100%`; browsers clip a long option label without an
  ellipsis, which is why the muted path line is part of the block.
- States:
  - `state.restoring` → disabled, one option `Loading folders…`, path line
    hidden.
  - `state.folders.length === 0` → disabled, one option `No saved folders`,
    path line hidden.
  - Folders exist, nothing open → enabled, `Choose a folder…` selected with
    `value=""`.
  - A folder is open → enabled, its option selected, `title` and the path line
    show its path.
  - While a scan runs the select stays **enabled**. Disabling the control the
    user just used would drop focus in some browsers, and a second change is a
    legitimate action.
- `change` handler:

```text
change : const path = select.value
         if (!path) return                       // the placeholder is a no-op
         const result = await scan(path, "", { fromSelect: true })
         if (!result.ok) set({ error: result.message })   // renderSelect restores
                                                          // the previous value
```

- `scan(path, "", { fromSelect: true })` adopts the listing exactly as
  `scan()` does — `root`, `token`, `tools`, `truncated`, `filter: ""`,
  `active: 0`, and keeps `selected`/`toolUrl` when the file is still listed —
  but it **does not touch `folders`**, does **not write the path back into the
  add form's inputs**, does **not close an open edit row**, and persists only
  `{ root }`. Those four exclusions are the whole difference between "add" and
  "select"; the shared code path stays shared.
- A failed scan leaves the selection unchanged; the render pass rewrites the
  select's value from `state.root`, so the control snaps back on its own. Do not
  mutate the select by hand.
- A scan started by a second `change` while the first is still in flight wins:
  keep a `scanSeq` counter and drop a response whose sequence is stale. Without
  it, a slow failure can clear a newer success.
- The previous behaviour of opening a folder by clicking a row is gone. The only
  ways to open a folder are this select, the add form, and the initial restore.
- The select is rendered on every state change even while the file rail is
  hidden, so when the user switches to it the control already shows the truth:
  the folder that is open, `Choose a folder…` after the open folder was
  deleted, or `No saved folders` when none are left.

### Reload button

The picker's header row holds the label and the reload control. Its box geometry
is the shared icon-action selector in the Saved folder row; only the dim state is its own.

- `.folder-picker-head` is a 24px-tall flex row — the height of the button — so
  adding the control does not change the block's height. The label keeps its
  `.field-label` type; `justify-content: space-between` puts the button at the
  picker's right edge, above the select's right edge.
- The glyph is a 14px stroke icon with the same `viewBox`, stroke width, and round
  caps as the pencil and trash: an open arc with an arrowhead, drawn as two paths.
  It is `aria-hidden` and `focusable="false"`, because the button's name carries
  the meaning.
- The button never spins. Motion in this app is one 1px card lift; a rotation
  would be a new motion rule for one control, and `prefers-reduced-motion` would
  have to switch it off again.
- States:

| Condition | Button |
| --- | --- |
| A folder is open, nothing in flight | enabled, `--text-muted`, `--row-hover` + `--text` on hover, shared focus ring |
| No folder open (`state.root` null) | `disabled`, dimmed |
| `state.restoring` | `disabled`, dimmed |
| A scan or a reload is in flight (`state.scanning`) | `aria-disabled="true"`, dimmed, clicks ignored |

- `disabled` is the real attribute for the two states where there is nothing to
  act on. During a scan the button is **not** disabled: disabling the control the
  user just pressed takes focus off it in some browsers, which is the same reason
  the selector stays enabled during a scan. `aria-disabled="true"` announces the
  busy state, the dim rule matches the disabled look, and the handler returns
  early. The dim value is the 0.5 the base `button:disabled` rule already uses.
- Focus stays on the button across a reload. It is not rebuilt by the render
  pass — `renderRail` toggles attributes on the existing node.
- A disabled button still matches `:hover`, so the dim rules also cover `:hover`
  and clear the background: neither unavailable state lights up under the pointer.
- Tab order follows DOM order: the header row comes before the select, so the
  button is the rail's first stop and the select the second. Visual order and
  reading order agree, and no positive `tabindex` is used to reverse them.
- Behaviour:

```text
#reload-files click : if (!state.root || state.scanning) return
                      const seq = ++scanSeq
                      set({ scanning: true })
                      const result = await rescan(state.root)   // the GET /api/folder
                                                                 // request scan() uses
                      if (seq !== scanSeq) return               // a later scan won
                      if (!result.ok) {
                        set({ scanning: false, error: result.message })
                        return
                      }
                      const stillListed = result.tools.some((t) => t.path === state.selected)
                      set({ scanning: false, token: result.token, tools: result.tools,
                            truncated: result.truncated,
                            active: clampActive(state.active),
                            selected: stillListed ? state.selected : null,
                            toolUrl: stillListed ? state.toolUrl : null })
```

- `rescan(path)` is the same request `scan()` makes, reduced to the listing: it
  returns `token`, `tools`, and `truncated` and nothing else. It does not
  resolve a path, does not write settings, and does not touch `folders` or the
  add form's inputs — reloading a folder is a read. A failure reports the API's
  message, or `Could not reload the file list. Try again.` when the request
  itself failed: there is no field to attach it to, so it goes to the status
  line like a selector failure.
- `filter` and `sort` are left alone. The reload refreshes the listing under the
  view the user chose, so the filtered rows, the heading count, and the truncation
  state all recompute from the new `tools` through the normal render pass. It is
  not a fresh `scan()`: no state is reset that the user did not ask to reset.
- The keyboard cursor stays on its index in the filtered list, clamped to the
  last row (0 when the list is empty, and the roving `tabindex` moves with it):
  `clampActive(index)` is `Math.min(index, Math.max(0, visible.length - 1))`. A
  reload never moves focus into the list.
- The open file stays selected and its pane untouched while its relative path is
  still listed. When it is gone, `selected` and `toolUrl` are cleared and the
  pane empties, as `scan()` already does: the iframe must not point at a file that
  no longer exists.
- `scanSeq` is shared with `scan()` and the selector, so a reload cannot paint a
  stale list over a newer scan, or the reverse.
- Rows already on screen stay while the request is in flight; skeleton rows
  appear only when the list is empty (`state.scanning && tools.length === 0`). A
  failed reload keeps the previous rows and reports on the status line, so the
  rail never blanks on an error.
- A reload runs while the rail is closed too, if it was started before the
  switch; the result fills the hidden list and is correct when the rail returns.
  The button itself is `display: none` with its rail, so no keyboard user can
  reach it from another state.

## File sorting

The `Files` heading row holds the sort control on the right:

```html
<div class="rail-heading-row">
  <h2 id="rail-heading" class="rail-heading">Files (12)</h2>
  <label class="sr-only" for="sort-select">Sort files</label>
  <select id="sort-select" class="sort-select">
    <option value="name">Name</option>
    <option value="time">Newest</option>
    <option value="path">Path</option>
  </select>
</div>
```

- `Name` sorts by file name, case-insensitive and numeric-aware
  (`file2` before `file10`), with the relative path as the tie-break. Default.
- `Newest` sorts by modification time, newest first, with the relative path as
  the tie-break.
- `Path` sorts by the full relative path, so files group by directory.
- The control lives in the heading row instead of a new rail row: at 180px
  `FILES (12)` needs about 60px and the select is capped at 50% of the row, so
  both stay on one line without wrapping.
- Changing the sort keeps the filter and the open folder, resets the keyboard
  cursor to the first row, and redraws the list. The selected file stays
  selected.
- The choice is stored in `localStorage` under `webtools:file-sort` and
  reapplied on load. An unknown stored value falls back to `Name`.

## Manager behaviour rules

| Action | Result |
| --- | --- |
| Click the row text | Nothing. The row is not a control. |
| Click the pencil | Open the inline editor for that row. No selection change. |
| Click the trash | Delete that folder immediately. No confirmation. |
| Add a folder | Save `{ folders }`, open `{ root }`, close any open editor, switch to the file rail, focus `#folder-select` (or `#rail-toggle` if it is disabled). The selector shows the new folder and the file list lists it. |
| Edit a row's nickname | Write `{ folders }`, close the form, focus that row's pencil. The selector's option text updates because it renders from `folders`. |
| Edit the **open** folder's path | Resolve, adopt the listing as `scan()` does, write `{ folders }`, close. The selector value and path line follow the new path. |
| Edit a **non-open** folder's path | Resolve, write `{ folders }`, close. The selection and file list are untouched. |
| Delete the **open** folder | Remove it, then clear `root`, `token`, `tools`, `selected`, `toolUrl`, `filter`, `truncated`; write `{ root: null, folders }`; set `notice: "Folder removed. Choose another folder to list its files."` The page **stays in the manager**: the file rail has nothing to show, so switching to it would trade a useful list for an empty one. |
| Delete a non-open folder | Remove it, write `{ folders }`. Selection, file list, and pane untouched. |
| Delete while its row is editing | Not possible — the trash is absent while the form is open. |
| Switch to the file rail | `data-active-rail="files"`. The manager, its controls, and an open edit draft all leave the screen but not the state. The single resizer stays and now drives the file rail. |
| Switch to the manager | `data-active-rail="manager"`. The file rail and its controls leave the screen; a scan already in flight still finishes and fills the hidden list. The resizer now drives the manager. |

- Deleting the open folder must clear the pane too: `renderPane` already hides
  the header and iframe when `selected` or `toolUrl` is null, so clearing
  `selected` and `toolUrl` is enough. Do not leave `root` pointing at a folder
  that is no longer saved.
- After clearing, the select renders `Choose a folder…` if other folders
  remain, or `No saved folders` if none do.
- The manager never writes `root`. Only `Add`, the selector, the restore path,
  and an edit of the open folder do.
- Deleting a folder never deletes files: the manager only edits the settings
  list.

## Focus and keyboard

DOM order, which is also the tab order. Only the open sidebar's controls are in it:

```text
#manager-toggle → #rail-toggle
  state `manager` → #folder-input → #folder-name-input → #scan-button
                    → row 1 pencil → row 1 trash → row 2 pencil → … → #rail-resizer
  state `files`   → #reload-files → #folder-select → #filter-input → #sort-select
                    → #tool-list (roving) → #rail-resizer
  state `none`    → (nothing between the toggles and the pane)
→ pane header buttons
```

- A closed sidebar, and the hidden resizer in `none`, are `display: none`: they
  are outside the tab order and outside the accessibility tree. `Tab` never
  enters a sidebar the user cannot see.
- The strip is the first focusable group inside `main`, so a keyboard user
  reaches the other rail with `Shift+Tab` to `#manager-toggle` / `#rail-toggle`
  and a press. No shortcut key is added for this; the strip is one stop away from
  either rail's first control.
- `#rail-resizer` is the last stop in either sidebar, in both states, because it
  follows both asides in the DOM. `Tab` reaches it right after the manager's list
  and right after the file rail's footer.

| Event | Focus |
| --- | --- |
| Open edit (pencil, click or keyboard) | `#folder-edit-path`, all text selected |
| Save succeeds | that folder's `.folder-edit` button |
| Save fails | the offending input |
| Cancel (button or Escape) | that folder's `.folder-edit` button |
| Add succeeds | `#folder-select` (the rail switched in the same step); `#rail-toggle` if the select is disabled |
| Add fails on a field | that field |
| Delete a row | next row's `.folder-edit`; else previous row's `.folder-edit`; else `#folder-input`; else `#manager-toggle` |
| Delete the open folder | same as above; the manager stays open, the selector is not focused, the status line announces |
| Edit row removed by Delete | no focus call |
| Selector `change` succeeds | the selector keeps focus |
| Selector `change` fails | the selector keeps focus; the status line reports |
| Press reload | the button keeps focus (it is `aria-disabled`, not disabled while scanning) and the list refreshes under it |
| Reload fails | the button keeps focus; the status line reports and the old rows stay |
| Press a toggle, either direction | that toggle keeps focus, including when the press closes the open rail |
| Switch rails some other way (add) | the target rail's first control, named above |

```text
Open edit     : set({ editing: path }); render; pathInput.focus(); pathInput.select()
Save / Cancel : set({ editing: null }); render;
                querySelector(`.folder-edit[data-path="${cssEscape(path)}"]`).focus()
Enter         : form submit (native in a text input) — validate, then commit
Escape        : keydown on the form — cancel, no request
Select folder : change on #folder-select — scan, no focus move
Toggle        : applyActiveRail(…) — no focus call, the button already has it
```

- Closing the open rail cannot lose focus: the toggle that closes it is outside
  both rails and keeps focus on itself.
- Opening a rail does not move focus into it. That would break the
  toggle-then-`Tab` model and would need an exception for the `none` state,
  where there is nowhere to go.
- The add path is the one case where focus must move, because the control that
  had focus is hidden in the same step. It and the `/` shortcut are the only
  paths that move focus into a rail, and both do it because the action itself
  opened that rail.
- Focus moves in one direction only otherwise: deleting focuses the next row,
  editing focuses the editor and returns to the pencil.
- An open row edit survives a switch to the file rail and back. Its draft is not
  a decision the rail switch gets to make, and the existing rule already treats
  focus leaving the form as non-cancelling. Returning to the manager re-renders
  the form from `state.editing`; focus stays on the toggle.
- Opening a second row's edit cancels the first without a prompt. Drafts are
  one line of text; a confirm dialog for that costs more than it saves.
- Tabbing leaves the form without cancelling: focus moves to the next row, the
  draft stays until the row is closed. Do not add a focus trap.
- No `Escape` handler on either rail: Escape belongs to the open form only.
- `/` still focuses `#filter-input` from anywhere outside a text field. If the
  file rail is closed, `/` opens it first (`applyActiveRail("files")`) and then
  focuses the filter; without that the keystroke would be a silent no-op on a
  `display: none` element.
- Arrow keys inside the file list are unchanged: `↑`/`↓`, `Home`/`End` move,
  `Enter`/`Space` open, each row carries `role="option"` with a roving
  `tabindex`.
- `#reload-files` is skipped by `Tab` while it is `disabled` — no folder open, or
  restoring — because a disabled button is not focusable. While it is only
  `aria-disabled` (a scan in flight) it stays focusable, so pressing it never
  moves focus off it.

## Validation and errors

One message at a time, in one line under the controls. `role="alert"` announces
it; `aria-invalid` and `aria-describedby` point at it; typing in the named field
clears all three and hides the line. Path errors are checked in this order:

| Trigger | Message | Field |
| --- | --- | --- |
| Path empty or whitespace | `Enter a folder path.` | path |
| Nickname over 40 characters | `Keep the nickname to 40 characters or fewer.` | nickname |
| Path missing | `There is no folder at that path.` | path |
| Path is a file | `That path is a file, not a folder.` | path |
| Path outside the allowed roots | `That path is outside the allowed roots.` | path |
| Path already saved (add form) | `That folder is already saved as "Design tools".` | path |
| Path resolves to another saved row (edit form) | `That folder is already saved as "Design tools".` | path |
| Request failed | `Could not check that folder. Try again.` | path |
| Settings write failed | `Could not save this folder. Try again.` | the last edited field |

- Server text is mapped from the API messages (`Folder does not exist`,
  `Not a directory`, `Path is outside the allowed roots`) to the sentences
  above; unknown messages fall back to the server text with a full stop.
- Nickname length is validated client-side before any request. The inputs do
  **not** carry `maxlength`: with `maxlength` the over-40 state cannot happen
  while typing and a paste is silently clipped, so the user never learns why
  the name changed. The entered text is preserved and the message explains it.
- Duplicate detection compares the resolved `root` returned by
  `GET /api/folder` against the other rows, not the typed string, so `~/x` and
  `/home/u/x` collide correctly.
- Validation errors never go to the global status line; only the inline alert
  announces them. Unexpected failures after a successful commit still use the
  status line, as elsewhere.
- A selector failure is not a field error: there is no form to attach it to, so
  it goes to the status line (`data-tone="error"`) and the select reverts.

## Save behaviour

- **Path unchanged:** update the row's name, write `{ folders }`, close the
  form. No folder request.
- **Path changed:** `GET /api/folder?path=…` first. On success, replace the row
  with the resolved root and the entered name, write `{ folders }`, close. If
  the edited row was the open folder, adopt the listing (`root`, `token`,
  `tools`, `truncated`), reset `filter`/`active`/`selected` exactly as `scan()`
  does, so the selector and file list follow the new path. On failure the form
  stays open with the message and nothing is written.
- **Add:** `GET /api/folder` → prepend `{ path: root, name }` to `folders` →
  write `{ root, folders }` → the new folder is open. This is the existing
  `scan()` behaviour, kept.
- **Select:** adopt the listing → write `{ root }` only. `folders`, the add
  form's two inputs, and an open edit row are all left alone: the add form keeps
  whatever draft it holds, so choosing a folder never destroys a draft in the
  manager.
- **Delete:** write `{ folders }`, or `{ root: null, folders }` when the open
  folder was removed.

## States

Manager:

| State | What renders |
| --- | --- |
| No saved folders | `p.rail-empty` under the `Saved folders` heading: `No saved folders yet. Add one above.` The add group is unchanged and focused normally. |
| Restoring settings | Add inputs and button `disabled`; the list is empty until settings arrive. |
| Folder being edited | One `li.is-editing`; every other row unchanged; list scroll position kept. |
| Open folder being edited | `li.is-editing.is-current`: `--row-selected` background plus the 2px accent bar. |
| At the 50-folder limit | Add `disabled`; the error line reads `You can save up to 50 folders.` |
| Many folders | `.saved` fills the sidebar and scrolls; the add group stays pinned above it. |
| 180px sidebar | Add group 138px inner; nickname ~81px; name and path each one ellipsised line; edit form 156px with Save and Cancel on one row. |
| Manager closed (`files` or `none`) | `display: none`: gone from the layout, the tab order, and the accessibility tree. Top strip icon dims. The width and an open edit draft are kept for the return. |

Rail:

| State | What renders |
| --- | --- |
| No saved folders | Select disabled, `No saved folders`; path line hidden; heading `Files`; `p.rail-empty`: `No folders saved yet. Add one in the folder manager.` |
| Restoring settings | Select disabled, `Loading folders…`; path line hidden; skeleton rows while the saved folder is re-scanned. |
| Folders exist, none open | Select enabled at `Choose a folder…`; path line hidden; empty: `Choose a folder to list its HTML files.` |
| Scanning | Skeleton rows (`current.scanning && current.tools.length === 0`); the select stays enabled. A scan finishes normally while the rail is closed and fills it for the next visit. |
| Reloading the list | Reload is `aria-disabled` and dimmed; rows already on screen stay. The heading count, the truncation state, the footer, and the cursor update when the response lands; the filter and the sort are unchanged. |
| No folder open, or restoring | Reload `disabled` and dimmed: there is nothing to re-scan. |
| No HTML files | `No .html files in this folder.` |
| No match | `No files match "scope".` |
| Truncated | Heading `Files (n+)`, footer `Showing the first n files.` |
| 180px sidebar | Select 156px; long nicknames clip, the path line still identifies the folder; sort select capped at 50% of the heading row. |
| Rail closed (`manager` or `none`) | `display: none`: gone from the layout, the tab order, and the accessibility tree. Second strip icon dims. |

Both rails closed (`none`): the strip and the pane only. Each toggle is dimmed
and titled `Show …`. This is the reading state — full width, no rail — and it is
one press away from either rail.

Restoring: `boot` applies the stored rail before settings arrive and never
changes it afterwards. `restore()`, `renderAll`, and a failed request update the
contents of whichever rail is open; none of them opens or closes a rail.

An open row edit when the manager is switched away: the form, its draft, and
`state.editing` are untouched and the row still shows the editor when the
manager returns. Focus stays on the toggle; `Escape` still cancels once the form
has focus.

## Responsive

The one-rail rule holds at every width, so the media query below only changes
the axis: grid columns become a flex column. There is no exclusivity rule inside
it and no breakpoint-dependent default.

```css
@media (max-width: 760px) {
  .layout { display: flex; flex-direction: column; }
  .edge-strip { flex: 0 0 28px; flex-direction: row; justify-content: flex-start;
    gap: var(--space-2); width: auto; padding: 0 var(--space-2);
    border-right: 0; border-bottom: 1px solid var(--border); }
  .sidebar { flex: 0 1 auto; max-height: 45%; min-height: 200px;
    border-right: 0; border-bottom: 1px solid var(--border); }
  #rail-resizer { display: none; }
  .pane { flex: 1 1 auto; }
}
```

- Order stays manager, rail, pane — the same order, now top to bottom. The strip
  is horizontal with both toggles side by side.
- One rule for both sidebars, `.sidebar`, because they are the same box: same
  flex basis, same 45% cap, same 200px floor, same hairline. Do not split the
  selector again — a manager-only rule is what the unified framework removes.
- Flex, not grid, for the same reason as before: the sidebar that is `display: none`
  takes no space, in the column as in the grid, so no state needs an extra rule.
- **Closing the open sidebar on a phone** leaves the strip and the pane: the pane
  takes the full column, which is the whole point of the third state. The
  toggles stay at the top; either one brings a sidebar back.
- No JS listens for a width change any more. Exclusivity is a property of the
  state, not of the viewport, so `NARROW_LAYOUT_QUERY`, `narrowLayout`, and its
  `change` handler are deleted. A `manager` state survives a resize to a phone
  unchanged.
- The width is ignored on the stack: the open sidebar is full width and the
  resizer is hidden, so a stored `--rail-w` only matters again above 760px.
- At 360 × 640 with either sidebar open the split is the same: 28px strip, a
  sidebar capped at 288px with its list scrolling, and a pane of about 324px.
  With neither open the pane gets the whole 612px.

## Microcopy

| Where | Text |
| --- | --- |
| Manager toggle name | `Toggle the folder manager` |
| Manager toggle title | `Hide the folder manager` / `Show the folder manager` |
| File list toggle name | `Toggle the file list` |
| File list toggle title | `Hide the file list` / `Show the file list` |
| Sidebar resizer name | `Resize the sidebar` (one label for both sidebars) |
| Manager heading | `Saved folders` |
| Path placeholder (add) | `~/projects/webapp` |
| Path label (add) | visually hidden: `Folder path` |
| Nickname label (add and edit) | `Nickname` + `(optional)` |
| Nickname placeholder (add) | `e.g. Design tools` |
| Add button | `Add` |
| Path label (edit) | `Folder path` |
| Save button | `Save` |
| Cancel button | `Cancel` |
| Edit button name | `Edit {name}` |
| Remove button name | `Remove {name}` |
| Manager empty list | `No saved folders yet. Add one above.` |
| Limit | `You can save up to 50 folders.` |
| Selector label | `Folder` |
| Selector placeholder | `Choose a folder…` |
| Selector, no folders | `No saved folders` |
| Selector, restoring | `Loading folders…` |
| Reload button name and title | `Reload the file list` |
| Reload failed (status line) | server text, else `Could not reload the file list. Try again.` |
| Rail empty, no folders | `No folders saved yet. Add one in the folder manager.` |
| Rail empty, no selection | `Choose a folder to list its HTML files.` |
| Rail empty, no HTML | `No .html files in this folder.` |
| Rail empty, no match | `No files match "{filter}".` |
| Delete notice (open folder) | `Folder removed. Choose another folder to list its files.` |
| Sort label | visually hidden: `Sort files` |
| Sort options | `Name`, `Newest`, `Path` |

## Accessibility

- Two labelled `aside` regions exist, `<aside id="folder-manager"
  aria-label="Folder manager">` and `<aside id="tool-rail" aria-label="Files">`,
  both carrying `.sidebar`, but only the open one is in the accessibility tree:
  the closed one is `display: none`. A landmark jump therefore lands in the
  sidebar the user can see, and each toggle's `aria-expanded` states that the
  other is collapsed.
- The strip is a plain group of two buttons, not a listbox or a radiogroup: the
  buttons are independent disclosures and either can be pressed from any state.
- `aria-current` is gone from the folder rows. Rows are no longer a set of
  navigational choices, and the open folder is stated by the select's own
  value, which every screen reader announces with the control. The `is-current`
  bar and tint are visual only.
- The selector has a real `<label for>`; no placeholder trick and no
  `aria-label` on top of the visible label.
- Icon-only buttons are named with their target: `Edit Design tools`,
  `Remove Design tools`, and the two strip toggles. Each toggle carries
  `aria-controls` and `aria-expanded` that match the visible state exactly.
- The reload button is icon-only and named `Reload the file list` in both
  `aria-label` and `title`, so the screen reader and the tooltip say the same
  words and neither is confused with the pane header's `Reload`, which re-requests
  the iframe. It is in the tab order, takes the shared 2px focus ring, and states
  that it is unavailable with `disabled` or `aria-disabled` rather than by
  disappearing.
- The one resizer is a focusable `role="separator"` element with
  `aria-orientation="vertical"`, `aria-label="Resize the sidebar"`,
  `aria-valuemin="180"`, `aria-valuemax="520"`, and a live `aria-valuenow`. The
  label names the region, not the content, so it stays true when the open
  sidebar changes. In `none` it is `display: none` and leaves the tab order with
  both sidebars.
- Errors are `role="alert"`, tied to the field with `aria-describedby`, and the
  field carries `aria-invalid="true"` until the value changes.
- Clearing the selection on delete is announced: the status line is
  `role="status" aria-live="polite"`, so `Folder removed. Choose another folder
  to list its files.` reaches a screen reader without moving focus.
- Focus is never lost when a row is rebuilt: every close path names a focus
  target (table above).
- `Escape` never destroys work silently outside the edit form; `Enter` saves
  only inside it.
- Contrast: `--danger` and `--text-muted` on `--surface` and `--surface-2` meet
  4.5:1 in both themes; no new pairs are introduced.
- All rail text is `--text-sm` (12.5px). The row is 42px tall and each action is
  24×24 with a 4px gap, so the hit areas are larger than the glyphs.
- Each rail is keyboard-operable end to end: add, edit, delete, select, reload,
  filter, sort, and move in the file list, with `Tab` alone. The hidden rail has
  no tab stops at all, so no tab sequence passes through an invisible control.

## Implementation notes

Files that change, in this order. Only steps 3, 4, and 5 touch behaviour.

1. `docs/ui/tokens.md` — delete the `--manager-w` row. `--rail-w` stays as the
   single sidebar width; no token is added by the one-sidebar rule.
2. `frontend/templates/apps/html_render.html` — add the shared class:
   `class="sidebar folder-manager"` on `#folder-manager` and `class="sidebar rail"`
   on `#tool-rail`. Delete `#manager-resizer`; give the surviving grip
   `id="rail-resizer"`, `aria-label="Resize the sidebar"`,
   `aria-valuemin="180"`, `aria-valuemax="520"`, `aria-valuenow="280"`, and place
   it after both asides. On `#manager-toggle`, ship the closed state:
   `aria-expanded="false"` and `title="Show the folder manager"`. Keep
   `aria-controls="folder-manager"`. `#rail-toggle` keeps `aria-expanded="true"`.
   Inside `#tool-rail`'s `.folder-picker`, wrap the `Folder` label in
   `<div class="folder-picker-head">` and add `#reload-files` beside it, with the
   two-path SVG from Folder selector. Ship the button `disabled`: at first paint
   no folder is open yet, so that is the true state, and the first render removes
   it. No `hidden` attributes, no inline class toggling.
3. `frontend/static/css/app.css` —
   - `.layout` to four tracks: `var(--handle-w) var(--rail-w) var(--rail-grip)
     minmax(0, 1fr)`.
   - Delete `body.manager-hidden .layout`, `body.rail-hidden .layout`, and
     `body.manager-hidden.rail-hidden .layout`, and the four-item `display: none`
     block that follows them.
   - Add `.sidebar` with the shared box (flex column, `min-height: 0`, padding,
     gap, surface, right hairline) and strip the duplicate geometry from
     `.folder-manager` and `.rail`; each keeps only its descendant rules.
   - Add the `[data-active-rail]` block from Layout: the `none` track override and
     the `display` rules for `.folder-manager`, `.rail`, and `#rail-resizer`.
     Place it after `.sidebar` so the hiding and showing rules win by source order.
   - Delete `--manager-w` from the token block and the `#manager-resizer` rules.
   - Reduce the 760px block to one `.sidebar` rule and one
     `#rail-resizer { display: none }`; the exclusivity rules it used to imply now
     live in the state block.
   - Add `.folder-picker-head`, add `.folder-reload` to the two existing
     `.folder-edit, .folder-remove` selector lists, and add the
     `.folder-reload:disabled` / `[aria-disabled="true"]` dim rules with their
     `:hover` (code in Folder selector). No other property is new: the button takes
     the row actions' box and hover, and the 0.5 dim is the base
     `button:disabled` value.
4. `frontend/static/js/apps/html-render/ui.js` — `renderAll` already renders both
   rails on every state change, which is what keeps the hidden rail correct when
   it comes back. One addition: `renderRail` sets `#reload-files`'s availability
   from `state.root`, `state.restoring`, and `state.scanning` — `disabled` for the
   first two, `aria-disabled="true"` for a scan in flight, neither attribute when
   a folder is open and nothing is running. Set the attributes on the existing
   node; do not rebuild the button.
5. `frontend/static/js/apps/html-render/index.js` —
   - Delete `RAIL_HIDDEN_KEY`, `MANAGER_HIDDEN_KEY`, `storedFlag`, `storeFlag`,
     `applyManager`, `applyRail`, `storedManagerHidden`, `NARROW_LAYOUT_QUERY`,
     the `narrowLayout` object, and its `change` listener.
   - Add the `#reload-files` click handler and `rescan(path)` (behaviour and code
     in Folder selector). `rescan` reuses the `GET /api/folder` call `scan()`
     already makes and returns `{ ok, token, tools, truncated, message }`; it
     writes no settings. Share `scanSeq` with `scan()` and the selector.
   - Add `ACTIVE_RAIL_KEY`, `ACTIVE_RAILS`, `DEFAULT_ACTIVE_RAIL`,
     `LEGACY_RAIL_KEYS`, `resolveActiveRail`, `storeActiveRail`,
     `removeLegacyRailKeys`, and `applyActiveRail` (code in Collapse controls and
     Storage).
   - `#manager-toggle` click → `applyActiveRail(active === "manager" ? "none" :
     "manager")`; `#rail-toggle` click → `applyActiveRail(active === "files" ?
     "none" : "files")`, reading `document.body.dataset.activeRail`.
   - `boot` replaces its two `apply*` calls with `resolveActiveRail` →
     `applyActiveRail(value, { persist: false })` → `storeActiveRail(value)` →
     `removeLegacyRailKeys()`, before `renderAll`.
   - The add submit handler replaces `el("scan-button").focus()` with
     `applyActiveRail("files")` and
     `focusVisible([el("folder-select"), el("rail-toggle")])`.
   - `focusAfterRemove` drops `el("folder-select")` from its fallback list and
     ends with `el("manager-toggle")`, so a delete never focuses a hidden rail.
   - The `/` shortcut calls `applyActiveRail("files")` before focusing
     `#filter-input`.
   - Width handling collapses to one path: delete `MANAGER_WIDTH_KEY`, its
     `storedWidth` read, its `applyWidth` call, and the `#manager-resizer`
     wiring. Keep `RAIL_WIDTH_KEY = "webtools:rail-width"`, `storedWidth`, and
     `wireResizer`, and call the helper once for `#rail-resizer` with
     `{ variable: "--rail-w", key: RAIL_WIDTH_KEY, min: 180, max: 520,
     fallback: 280 }`. The drag handler resolves its target from
     `document.body.dataset.activeRail` (code in Layout) and returns in `none`.
6. `frontend/static/js/apps/html-render/state.js` — no change. The rail choice is
   a browser preference like the theme and the width, not app settings.

Tests: `tests/test_pages.py` asserts markup only and needs no rewrite. Add one
assertion that `#manager-toggle` ships `aria-expanded="false"` and the title
`Show the folder manager`, since that is now the default state the page renders
before the module runs. Add a second that `#reload-files` ships
`aria-label="Reload the file list"`, the same `title`, and `disabled`, since that
is its first-paint state.

Four implementation rules that are easy to miss:

- `renderFolders` must not rebuild the list while the row named by
  `state.editing` is already in the edit state in the DOM. Typing in the filter
  or any unrelated `set()` would otherwise destroy an open draft. Rebuild when
  `editing` changes, when no edit row exists, or when the edit row's
  `data-path` differs. Closing the edit (`editing = null`) always rebuilds.
- Build all text with `textContent`. The path and nickname are user data and
  must never reach `innerHTML`.
- `renderFolderSelect` must rewrite the select's `value` and its option list on
  every render, including after a failed selection. That is what makes a failed
  scan snap the control back without extra code.
- Reload must not call `scan()`. `scan()` resolves the path, resets `filter` and
  `active`, touches `folders`, and writes settings; the reload keeps all of them
  and only replaces `token`, `tools`, and `truncated`. Call `rescan(state.root)`
  and set those three plus the clamped `active` and the re-checked `selected`.

No backend change is needed: `PUT /apps/html-render/api/settings` already
accepts `root`, `last_tool`, and an ordered `folders` array of `{path, name}`,
and validates paths, directories, name length, and `MAX_SAVED_FOLDERS`.

## Avoid

- No state where both sidebars are visible. No `grid-template-columns` list that
  carries a second width variable at any breakpoint.
- No second width token, no second resizer element, and no second width key:
  `--rail-w`, `#rail-resizer`, and `webtools:rail-width` are the only ones.
- No per-sidebar split of the 760px rules: both asides are `.sidebar` and take
  the same stacked flex rules.
- No second storage key for rail visibility, and no read of the legacy pair after
  the migration has run.
- No no-op toggle: pressing the open rail's toggle closes it.
- No breakpoint-dependent default and no JS width listener.
- No popover, dialog, or context menu for editing. One interaction model only.
- No new colour, radius, shadow, or spacing token; no accent on `Add`.
- No `maxlength` on the nickname inputs, and no silent truncation.
- No `innerHTML`, no inline `style`, no inline `<script>`.
- No confirmation dialogs for delete or for cancelling an edit.
- No focus trap, no automatic row reordering on edit or on select, no drag to
  reorder.
- Do not make the manager select a folder, and do not leave a click-to-open row
  in it.
- Do not put a collapse button inside a rail; it disappears with the rail.
- Do not duplicate the folder list into the rail. The rail holds the selector,
  the filter, the sort, and the files.
- No second `Reload` text label. The pane header's reloads the iframe; the rail's
  is the icon in the picker head, named `Reload the file list`.
- Do not reset the filter, the sort, or the keyboard cursor on reload, and do not
  write settings from it: it is a re-read, not a `scan()`.
- No spinner, no rotation, no new dim value: the reload's unavailable look is the
  existing `button:disabled` 0.5 opacity.
