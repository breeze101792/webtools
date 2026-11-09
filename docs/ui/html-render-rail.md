# HTML Render rail — add and edit folders

Reference mockup: `docs/ui/html-render-rail.html`.
Supersedes the Folder row example in `docs/ui/components.md`; update that file
when this lands. Tokens are in `docs/ui/tokens.md` and are not extended here.

## Goal

Make saving a folder one visible unit — path, optional nickname, Add — and give
every saved folder a way to change its path and nickname without re-adding it.
The rail is 280px by default, draggable 180–520px, so every rule below must hold
at 180px.

## Decisions

1. **The add controls become one inset group.** Today the path input and the
   nickname input are the same size in one wrapping row, so the nickname looks
   like a second path and nothing links it to the saved list. The group gives
   the trio one surface (`--surface-2`, 1px border, `--radius-md`, 8px padding),
   a visible `Nickname (optional)` label, and one error line directly under the
   controls. This reuses the inset pattern already used by `.tz-summary`.
2. **Editing is inline in the row.** The row swaps its two text lines for a path
   input, a nickname input, Save, Cancel. Rejected: a popover has no room at
   180px (a 220px popover over a 180px rail covers the list it belongs to and
   needs collision handling); a dialog steals context and needs a focus trap.
   Inline edit is already the app's pattern for Settings group rename
   (`.group-row.is-renaming`: input in place, Enter commits, Escape cancels), so
   keyboard users get the same model in both places. The row grows in height
   instead of width, which is what a narrow rail can afford.
3. **Rows show the nickname and the path.** The current tooltip-only path is
   invisible while editing, and a truncated tooltip is not a path display. Name
   is `--text-sm` at weight 550; path is `--text-sm` mono in `--text-muted`, one
   line, ellipsised. At 180px both truncate; the button keeps `title` with the
   full path.
4. **Duplicate paths are an error, not a silent rename.** Re-adding an existing
   path used to move it to the top and take the new nickname. With edit
   available, re-adding is never the right way to rename; the add form says so
   and names the existing entry.

## Rail anatomy

```
rail
├─ form.folder-add          path, nickname + Add, one error line
├─ section.saved            heading + list, scrolls at 45% of the rail
│  ├─ h2.rail-heading       "Folders"
│  ├─ ul.folder-list        li.folder-item × n  (or p.rail-empty)
├─ input.filter             unchanged
├─ div.rail-heading-row      "Files (n)" + select.sort-select
├─ ul#tool-list             unchanged
└─ p#rail-empty, p#rail-footer
```

Add stays above the saved list and outside its scroll container, so it remains
reachable with fifty folders saved.

## Layout

Rail padding is `--space-3` (12px) on each side; the add group adds a 1px border
and `--space-2` (8px) padding; grid column gap is `--space-2`.

| Rail width | Group inner width | Nickname input | Add button |
| --- | --- | --- | --- |
| 180px | 138px | ~81px | ~49px |
| 280px (default) | 238px | ~181px | ~49px |
| 520px (max) | 478px | ~421px | ~49px |

- Below 280px nothing wraps: the grid is `minmax(0, 1fr) auto`, so the nickname
  input shrinks and the Add button keeps its label. No horizontal scroll, no
  clipped button.
- The path input always spans both columns. The nickname label spans both
  columns too, so `Nickname (optional)` never wraps inside an 81px column.
- At 520px the nickname field is long but the structure does not change — the
  same three rows at every width.
- Row buttons: `--space-1` vertical padding, two 17px lines, two 24px actions.
  A row is ~42px, ~48px when current (unchanged line height, no marker height).
- The edit form is full width inside the item: 140px at 180, 240 at 280.

280px:

```
┌──────────────────────────────────┐
│ ┌──────────────────────────────┐ │
│ │ [/mnt/projects/webapp       ]│ │
│ │ Nickname (optional)          │ │
│ │ [e.g. Design tools  ][ Add ] │ │
│ └──────────────────────────────┘ │
│ FOLDERS                          │
│ ┃ Design tools          ✎  ⌫     │
│ ┃ /mnt/…/docs/design             │
│   Firmware              ✎  ⌫     │
│   /mnt/…/firmware               │
│ [Filter files…                 ] │
│ FILES (12)                       │
└──────────────────────────────────┘
```

The `┃` is the 2px `--accent` inset bar on the current folder.

## Tokens used

| Token | Use here |
| --- | --- |
| `--surface-2` | add group, row being edited |
| `--border` | add group and edit inputs |
| `--text` | names, labels on hover |
| `--text-muted` | field labels, paths, action icons |
| `--danger` | error text, remove hover, invalid input border |
| `--accent` | current-folder inset bar, Save |
| `--row-hover` | row and action hover |
| `--row-selected` | current row, current row while editing |
| `--focus-ring` | every focus outline, 2px, 2px offset |
| `--space-1..3` | padding and gaps |
| `--radius-sm` / `--radius-md` | rows and actions / add group |
| `--font-mono` | paths, path inputs |
| `--text-sm`, `--weight-medium` | all rail text |

No new colour, size, or spacing value. The only non-token numbers are icon
sizes (14px), action boxes (24px), and the 2px bar, all already present in
`app.css`.

## Add group

```html
<form class="folder-add" id="folder-form" autocomplete="off" aria-label="Add a folder">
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
.rail .folder-add { flex: 0 0 auto; display: grid;
  grid-template-columns: minmax(0, 1fr) auto; gap: var(--space-2);
  padding: var(--space-2); background: var(--surface-2);
  border: 1px solid var(--border); border-radius: var(--radius-md); }
.folder-add .field-path,
.folder-add .field-label,
.folder-add .folder-add-error { grid-column: 1 / -1; }
.folder-add input { min-width: 0; width: 100%; }
.folder-add #folder-input { font-family: var(--font-mono); }
.field-label { margin: 0; color: var(--text-muted); font-size: var(--text-sm); }
.folder-add-error { margin: 0; color: var(--danger);
  font-size: var(--text-sm); overflow-wrap: anywhere; }
```

- The path input is mono and full width; the existing `input` base gives the
  height, border, radius, and `--text-sm` size, and matches the button height.
- `Add` is neutral, not `.primary`: the list is the page's subject, and an
  accent button here would compete with `Save` inside an open editor. Only one
  accent button is visible in the rail at a time.
- While `state.restoring` is true both inputs and the button are `disabled`
  (existing behaviour). While a scan is running only the button is disabled; its
  label stays `Add`.
- Submitting `Add` cancels an open row edit before scanning.
- At `MAX_SAVED_FOLDERS` (50) the button is disabled and the error line reads
  `You can save up to 50 folders.`
- Success keeps the resolved path in the path input, clears the nickname input,
  and leaves focus on `Add`.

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

## Folder row

```html
<li class="folder-item is-current" data-path="/mnt/projects/webapp/docs/design">
  <button type="button" class="folder-row" data-path="/mnt/projects/webapp/docs/design"
          aria-current="true" title="/mnt/projects/webapp/docs/design">
    <span class="folder-name">Design tools</span>
    <span class="folder-path">/mnt/projects/webapp/docs/design</span>
  </button>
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
.folder-item.is-current { box-shadow: inset 2px 0 0 var(--accent); }
.folder-list { display: flex; flex-direction: column; gap: var(--space-1); }

.folder-row { display: flex; flex-direction: column; min-width: 0;
  padding: var(--space-1) var(--space-2); border: 0; border-radius: var(--radius-sm);
  background: transparent; color: var(--text); text-align: left; cursor: pointer; }
.folder-row:hover { background: var(--row-hover); }
.folder-row[aria-current="true"] { background: var(--row-selected); }
.folder-name { overflow: hidden; font-size: var(--text-sm);
  font-weight: var(--weight-medium); text-overflow: ellipsis; white-space: nowrap; }
.folder-path { overflow: hidden; color: var(--text-muted);
  font-family: var(--font-mono); font-size: var(--text-sm);
  text-overflow: ellipsis; white-space: nowrap; }

.folder-actions { display: flex; flex: 0 0 auto; gap: var(--space-1); }
.folder-edit, .folder-remove { display: inline-flex; align-items: center;
  justify-content: center; width: 24px; height: 24px; padding: 0; border: 0;
  border-radius: var(--radius-sm); background: transparent;
  color: var(--text-muted); line-height: 1; }
.folder-edit:hover, .folder-remove:hover { background: var(--row-hover); color: var(--text); }
.folder-remove:hover { color: var(--danger); }
.folder-icon { width: 14px; height: 14px; fill: none; stroke: currentColor;
  stroke-width: 1.5; stroke-linecap: round; stroke-linejoin: round; }
```

- The row button keeps the class `.folder-row`; its accessible name is its text
  (nickname, then path), so no `aria-label` is added and the path is announced.
  `title` keeps the full path available when both lines ellipsise.
- The pencil is a 24×24 borderless icon button, the same geometry the remove
  control already uses. Remove's glyph changes from `×` to a 14px trash icon so
  the two actions read as one icon pair; both keep their `aria-label`.
- Delete is immediate, as today, with no confirmation. It is hidden while the
  row is being edited so Save and a destructive action never sit side by side;
  Cancel brings it back.
- Hover on either action changes the icon to `--text`; remove changes it to
  `--danger`. Both keep the shared focus ring.
- `is-current` on the `li` draws the 2px accent bar; `aria-current="true"` on
  the button keeps the tint and is the semantic marker. Both come from the same
  `root === path` test.

## Edit form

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
  is the only child of the `li`; open button and actions are removed while it is
  open, so there are no nested buttons and no hidden delete target.
- `Save` is the scope's single `.primary`; `Cancel` is neutral.
- Enter in either input submits natively; the submit handler validates and
  commits. Escape cancels.
- `aria-invalid="true"` and `aria-describedby="folder-edit-error"` are set on
  the offending input when the message appears, and removed when it clears.
- The nickname may be left empty; the saved name becomes the folder's base name
  (`folderName(path)`), the same rule the backend applies. The input's
  placeholder is that base name, so the result is visible before saving.

## Focus and keyboard

| Event | Focus |
| --- | --- |
| Open edit (pencil, click or keyboard) | `#folder-edit-path`, all text selected |
| Save succeeds | that folder's `.folder-edit` button |
| Save fails | the offending input |
| Cancel (button or Escape) | that folder's `.folder-edit` button |
| Add fails on a field | that field |
| Delete a row | next row's `.folder-row`; else previous; else `#folder-input` |
| Edit row removed by Add or Delete | no focus call; Add keeps focus |

```text
Open edit     : set({ editing: path }); render; pathInput.focus(); pathInput.select()
Save / Cancel : set({ editing: null }); render;
                querySelector(`.folder-edit[data-path="${cssEscape(path)}"]`).focus()
Enter         : form submit (native in a text input) — validate, then commit
Escape        : keydown on the form — cancel, no request
```

- Opening a second row's edit cancels the first without a prompt. Drafts are
  one line of text; a confirm dialog for that costs more than it saves.
- Tabbing leaves the form without cancelling: focus moves to the next row, the
  draft stays until the row is closed. Do not add a focus trap.
- No `Escape` handler on the rail: Escape belongs to the open form only.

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

## Save behaviour

- **Path unchanged:** update the row's name, write `{ folders }`, close the
  form. No folder request.
- **Path changed:** `GET /api/folder?path=…` first. On success, replace the row
  with the resolved root and the entered name, write `{ folders }`, close. If
  the edited row was the current folder, adopt the listing (`root`, `token`,
  `tools`, `truncated`), reset `filter`/`active`/`selected` exactly as `scan()`
  does, so the pane and file list follow the new path. On failure the form stays
  open with the message and nothing is written.
- Removing the active folder leaves `state.root` and the file list untouched
  today; this design does not change that. The row disappears and no row is
  current until another is opened.

## States

| State | What renders |
| --- | --- |
| No saved folders | `p.rail-empty` under the `Folders` heading: `No saved folders yet. Add one above.` The add group is unchanged and focused normally. |
| Folder being edited | One `li.is-editing`; every other row unchanged; list scroll position kept. |
| Active folder being edited | `li.is-editing.is-current`: `--row-selected` background plus the 2px accent bar; the `Folders` heading does not change. |
| 180px rail | Nickname input ~81px, Add ~49px; name and path each one ellipsised line; edit form 140px wide with Save and Cancel on one row (~106px). |
| Many folders | `section.saved` keeps `max-height: 45%` and scrolls; the add group and the file area stay fixed. The last visible row is cut by the scroll edge — no fade, no shadow. |
| Restoring settings | Add inputs and button `disabled`; the saved list is empty until settings arrive. |
| Folder being scanned | Add is `disabled`; the file list shows its existing skeleton rows. |

## Microcopy

| Where | Text |
| --- | --- |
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
| Empty list | `No saved folders yet. Add one above.` |
| Limit | `You can save up to 50 folders.` |
| Sort label | visually hidden: `Sort files` |
| Sort options | `Name`, `Newest`, `Path` |

## Accessibility

- Every control is a native `button`, `input`, or `form`; nothing is click-only.
- The current row carries `aria-current="true"` and a visual bar, so the state
  survives both the tint being removed and the row being edited.
- Icon-only buttons are named with their target: `Edit Design tools`,
  `Remove Design tools`.
- Errors are `role="alert"`, tied to the field with `aria-describedby`, and the
  field carries `aria-invalid="true"` until the value changes.
- Focus is never lost when a row is rebuilt: every close path names a focus
  target (table above).
- `Escape` never destroys work silently outside the edit form; `Enter` saves
  only inside it.
- Contrast: `--danger` and `--text-muted` on `--surface` and `--surface-2` meet
  4.5:1 in both themes; no new pairs are introduced.
- All rail text is `--text-sm` (12.5px), matching the file list; the row is 42px
  tall, so the hit area is larger than the text.

## Implementation notes

Files that change, in this order:

1. `frontend/static/css/app.css` — delete the `.folder-form` rules (the block
   near the top and `.rail .folder-form`), add `.folder-add`, `.field-path`,
   `.field-label`, `.field-optional`, `.folder-add-error`, `.rail-heading-row`,
   `.sort-select`; extend `.folder-item` (grid, `is-editing`, `is-current`),
   `.folder-row` (column flex, spans), `.folder-list` (gap), and
   `.folder-remove`; add `.folder-actions`, `.folder-edit`, `.folder-icon`,
   `.folder-edit-form`, `.folder-edit-input`, `.folder-edit-path`,
   `.folder-edit-error`, `.folder-edit-actions`.
2. `frontend/templates/apps/html_render.html` — replace the `form.folder-form`
   block with the add group above; keep the ids `folder-form`, `folder-input`,
   `folder-name-input`, `root-list`, `scan-button` and add `folder-add-error`.
3. `frontend/static/js/apps/html-render/state.js` — add `editing: null`.
4. `frontend/static/js/apps/html-render/ui.js` — rebuild `renderFolders` with
   the row and edit markup; `renderBar` keeps its disabled logic and also
   disables Add at the folder limit.
5. `frontend/static/js/apps/html-render/index.js` — `scan` reports failures to
   the caller instead of `state.error`; add `openEdit`, `cancelEdit`,
   `saveEdit`, `showFieldError`, `clearFieldError`, the Escape handler, and the
   focus helpers.

Two implementation rules that are easy to miss:

- `renderFolders` must not rebuild the list while the row named by
  `state.editing` is already in the edit state in the DOM. Typing in the filter
  or any unrelated `set()` would otherwise destroy an open draft. Rebuild when
  `editing` changes, when no edit row exists, or when the edit row's
  `data-path` differs. Closing the edit (`editing = null`) always rebuilds.
- Build all text with `textContent`. The path and nickname are user data and
  must never reach `innerHTML`.

No backend change is needed: `PUT /apps/html-render/api/settings` already
accepts an ordered `folders` array of `{path, name}` and validates paths,
directories, name length, and `MAX_SAVED_FOLDERS`.

## Avoid

- No popover, dialog, or context menu for editing. One interaction model only.
- No new colour, radius, shadow, or spacing token; no accent on `Add`.
- No `maxlength` on the nickname inputs, and no silent truncation.
- No `innerHTML`, no inline `style`, no inline `<script>`.
- No confirmation dialogs for delete or for cancelling an edit.
- No focus trap, no automatic row reordering on edit, no drag to reorder.
