# HTML Render — folder manager, folder tabs, file browser

Reference mockup: `docs/ui/html-render-rail.html` (19 frames: 1 first-visit
manager, 2 manager row hover and focus, 3 click a row → file rail, 4 file rail
at 180px, 5 active-tile click no-op, 6 no folders and add error, 7 file rail
with no folder open, 8 neither rail with the close badge, 9 close badge focus,
10 icon picker at 180px with overflow, 11 dark theme, 12–13 the 360px strip
row with the manager and file drawer over the pane, 14 icon picker at 280px
with a checked icon and its focus ring, 15 icon picker in the dark theme at
180px, 16 reorder drag with the insertion marker, 17 the same in the dark
theme, 18 the 360px row with a horizontal marker, 19 the 360px pane with the
drawer closed after choosing a file).
The Folder manager row, File rail, Edge strip, Edge strip folder tab, and
Folder icon picker examples in `docs/ui/components.md` describe this markup.
Tokens are in `docs/ui/tokens.md`; the one token value change is `--handle-w`:
**56px** (one 24px manager toggle, the separator, and the open-folder tiles — a
28px tile in a 36px slot), and both sidebars share `--rail-w`.

The open-folder tab list has **one rendering**: the vertical letter/icon tiles
in the left edge strip (`#edge-tabs`). There is no horizontal tab strip in the
pane. Each tile activates its folder, switches to the file rail, and shows a
close badge on hover or keyboard focus. `state.tabs` is the one list; the tiles
render from it and its key. The tile order is the stored `tabs` order and the
user can change it: drag a tile to a new position, or with a tile focused press
`Alt+↑`/`Alt+↓` to move it one slot (decisions 24 and 25). The saved `folders`
list keeps its own order and is never touched by a reorder.

## Goal

Two rails with one job each, and **only one of them on screen at a time**:

- **Folder manager** (far left) — add, edit, and delete saved folders, and open
  one: the row's name/path area is a native button that opens that folder as a
  workspace and switches to the file rail. The pencil edits, the trash deletes;
  neither opens the folder.
- **File rail** — the header with the open workspace's name and the close
  button, the filter with its reload control beside it, the sort control, and
  the file list. No folder selector, no add form, no folder rows, no edit or
  delete controls. The open folder is chosen outside the rail and is shown by
  the active tile in the edge strip and the sidebar title.

Plus one group in the edge strip:

- **Edge-strip folder tabs** (in the left edge strip, below the one manager
  toggle and a separator) — one 28×28 letter or icon tile per open folder, in
  the stored `tabs` order (appended in open order, reordered by drag or
  `Alt+↑`/`↓`), with a 16×16 close badge on the tile's top-right corner that shows
  on hover or keyboard focus. Clicking a tile activates that folder and switches
  to the file rail; the badge, or `Backspace`/`Delete` on the focused tile,
  closes it. It is the only place the open folders are listed: there is no
  horizontal tab strip in the pane. Each saved folder can carry a built-in icon
  id from a fixed allowlist; the default is the first letter of the nickname.

Folder switching has exactly two sources: the **edge tiles** (the folders
already open) and the **folder manager rows** (every saved folder). Opening a
folder from either one adds its tile if absent, makes it active, scans it, and
switches the page to the file rail. The manager stays the one place a saved
folder is added, edited, or deleted; its row button is the one place a saved
folder is opened from the list, and the tiles repeat the already-open ones.
Neither source reorders the saved list, and no control in the file rail changes
the folder.

Setup and viewing never share the screen, so both asides are the same box at the
same width and occupy the same column above 760px. The open sidebar is one of
three values — `manager`, `files`, or `none` — and every viewport width obeys
it. There is no width at which both are visible. The first visit opens the
**manager**, so an empty page has the control that adds or picks a folder in
front of it. Below 760px the open sidebar is an **overlay drawer** over the
pane (decision 27): it starts closed on a returning visit, closes when a file
is chosen, and leaves the pane at full height whenever it is closed.

## Decisions

1. **Two rails, one edge strip, one open at a time, one edge toggle.** The edge
   strip at the far left holds a single 24×24 toggle button — the folder manager
   — stacked above a separator and the open-folder tiles. A handle inside a rail
   disappears with the rail, so the control that reopens a closed rail must live
   outside both rails — one strip is cheaper than two strips (one column of strip
   on every screen and one row of height on mobile, where the strip turns
   horizontal). Each open sidebar also carries a header close button (decision
   28): it is a close control, never the reopen path, so the strip stays the one
   control that survives the closed state. The file rail has **no** edge toggle:
   it is opened by a tile, a manager row, the add form, or `/`, and closed by
   its header close button or by the manager toggle (which swaps to `none` when
   the manager is already open) — see decisions 2, 22, 23, and 28. The strip is
   56px wide since decision 18; removing the second toggle changes no width.
2. **The manager toggle opens its rail; pressing it again closes that rail.**
   The toggle is a disclosure, not a two-option switch: `aria-expanded="true"`
   means the manager is on screen, and pressing it flips that. When the file
   rail is open, pressing the manager toggle swaps the manager in (`files` →
   `manager`); when the manager is open, it leaves neither rail open (`manager` →
   `none`) and the pane takes the whole width. `none` is reached from the
   manager state by this toggle, from either sidebar by its header close button
   (decision 28), and, below 760px, when a file is chosen from the open
   drawer (decision 27); the file rail has no toggle of its own. Rejected: a no-op while
   the manager is open — the pane could never reach full width, and
   `aria-expanded` would describe a control that does nothing in one of its two
   states. Rejected: treating the states as radio buttons — it removes the
   full-width pane, which is the point of a one-rail layout. Rejected: keeping a
   file-list toggle beside the manager toggle — the file rail is opened by
   choosing a folder (a tile, a row, the add form, `/`), so a separate button
   only duplicates that action and costs a second 24px target in the strip.
3. **The folder manager is the default, and the last choice is stored.** First
   visit opens `manager`: with no selector in the file rail, the file rail with
   no open folder is an empty list, and the manager is the one place that both
   adds a folder and opens a saved one. Rejected: `files` as the default — a
   first visit would show an empty rail whose only way out is a tile (none yet)
   or the manager toggle; rejected: a data-dependent default (open the manager
   only when no folders are saved) — it needs a swap after `restore()` resolves,
   so boot would flash and depend on request timing, and the manager is useful
   with folders saved too. Rejected: a breakpoint-dependent default for the
   desktop layout — the choice is one value at every width (amended by decision
   27 for the narrow drawer, which boots closed when a rail is stored). One key,
   `webtools:active-rail`, holds `manager`, `files`, or `none`; a valid stored value wins, and missing or unrecognised
   falls back to `manager`, after one migration of the old pair. The legacy
   `webtools:manager-hidden` / `webtools:rail-hidden` pair is migrated once and
   then deleted; the file-only row maps explicitly to `files`, not through the
   default — see Storage.
4. **A hidden rail is `display: none`, not merely off-canvas.** It leaves the
   layout, the tab order, and the accessibility tree together, so a keyboard or
   screen-reader user cannot land in a rail they cannot see. The cost is that
   rail-to-rail movement starts at the strip; that is one `Shift+Tab` and a
   press.
5. **The manager keeps the add group and the saved list**, unchanged in form.
   The add group moved out of the rail with the rows, which is the point: the
   rail is now a view, not a settings page.
6. **A row's name/path area is a native button; the pencil and trash are
   sibling buttons.** The manager is the default view and the one place every
   saved folder is listed, so the row's main box opens the folder and the two
   icon actions manage it. The row's main area is a `<button type="button"
   class="folder-info folder-open">` containing the name and path spans; the
   pencil and trash sit in `.folder-actions` beside it, so no button nests in
   another. Clicking anywhere in the button's box — including its own padding —
   opens the folder; the 4px grid gap and the actions are outside it and do not.
   Rejected: a static row — the manager would list folders that cannot be
   opened, forcing a trip to the tile strip that has no tile yet; rejected: a
   third 24px "open" icon button — a 156px row has no room, and the row's own box
   is the largest and most obvious target; rejected: making the `li` clickable
   with a script — not focusable, not keyboard-operable, and it would have to
   exclude the nested pencil/trash by hand.
7. **Folder switching lives in the edge tiles and the manager rows; the file
   rail has no selector.** The selector was a second list of saved folders inside
   the rail that lists files. With the manager one toggle away and always the
   default first view, a select in the file rail duplicates the same list, needs
   a muted path line to repair its clipped option labels, and puts a
   folder-changing control in a rail whose one job is files. Rejected: a folder
   `<select>` in the heading or filter row — same second list, less room (at
   180px the heading row is full with `Files (12)` and the sort select); rejected:
   a dropdown menu of folders — a custom widget that still duplicates the manager
   list. The native-select reasoning it used to carry still applies to the one
   native select that remains, the sort select; the icon field is a radio-tile
   grid (decision 21).
8. **Selection does not reorder the saved list.** Opening a folder from a
   manager row or from an edge tile must not move it to the top of the manager.
   Today `scan()` prepends the scanned folder to `folders`; both open paths skip
   that, and a tile click touches `root` and `tabs` only.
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
12. **Reload is an icon in the file rail's filter row, not a second text
    button.** The pane header's `Reload` re-requests the preview iframe; this one
    re-scans the open folder and refreshes the list. The two must not read as the
    same control, and two text labels reading `Reload` on one screen would. The
    rail's control is a 24×24 icon button at the right end of the filter row,
    directly above the `Files (n)` heading row: it touches `root`'s listing, so
    by the rail's own rule it belongs in the file rail, not in the manager.
    Rejected: the `Files (n)` heading row beside the sort select — at 180px the
    row has 156px, and the heading (~65px) + 24px button + gaps + sort select
    (up to 50% = 78px) need ~183px, so either the heading or the sort would clip;
    the filter row has the height and the slack (the filter keeps 124px at
    180px). Rejected: a text button beside the pane's — a labelled `Reload` next
    to a differently-labelled `Reload` invites the wrong click; an icon with a
    name and a tooltip states its scope. The pane keeps its label unchanged.
13. **Open folders stay as an ordered list, appended in open order.** Opening
    a folder — the manager's Add, a manager row click, a restore, or a tile click
    on a folder not yet open — adds its entry at the end if it has none and makes
    it active. One entry per folder path; no duplicates and no pinning step.
    Closing an entry removes the open view only, never the saved folder. The
    list is in open order until the user changes it: a tile drag or `Alt+↑`/`↓`
    moves an existing entry and that becomes the stored order (decisions 24 and
    25); opening another folder still appends at the end. Rejected:
    pinned or favourite tabs — a second state for the same folder, and a pin
    control the user has to learn before the list is useful. Rejected: sorting by
    name — the position of a tile would change on its own while the user works;
    the order is only ever what the user made, by opening folders or by placing
    a tile. Rejected: a second list of folder buttons in the rail — the manager
    rows are the complete list and the tiles exist to avoid opening the manager.
14. **The open-folder list is app settings: an ordered `tabs` array beside `root`
    and `folders`.** The active entry is `root`; there is no second active field
    that could disagree with it. No per-tab file memory: `last_tool` stays global
    and is cleared by a tile click or a manager row click. Rejected:
    `localStorage` — the open folders
    follow the user like `folders` do and belong in the same document, so export,
    import, and a second browser see the same tiles; a browser key would also
    need a migration for no visible gain. Rejected: a stored `active_tab` — it
    duplicates `root` and allows two sources of truth after a row click, a tile
    click, or a delete. Rejected: a per-tab last file — it doubles the selection state and
    the restore path for a flow (open folder, click a file, come back) the global
    `last_tool` already covers. An entry whose saved folder is deleted from
    another browser is dropped on the next settings read (the server and the
    client both keep `tabs` within `folders`); the manager's own delete drops
    the tile immediately; see Delete.
15. **The open-folder tabs live only in the edge strip; there is no strip in the
    pane.** The edge strip is always on screen in every rail state and at every
    width, so the tiles need no second column and no row of the pane: the
    manager toggle stays at the top, a hairline separator follows, and the open
    folders stack below as 28×28 letter or icon tiles, scrolled by the group,
    never by the strip (the toggle stays put). A tab switch is available with
    nothing selected and with either rail open, which is exactly when it is
    wanted. Rejected: a horizontal strip at the top of `section.pane` — a second
    rendering of the same list (two render keys, two focus targets, two close
    controls), a permanent 37px row above the preview the pane exists to show,
    and a second place a folder switch lives. Rejected: tabs in the file rail
    under the heading — they would vanish in `manager` and `none`.
16. **Close closes the view, not the folder.** The manager's saved list stays the
    only owner of `folders`. Closing the active tile activates the next tile
    down the list (the entry after it), else the one above; closing an inactive
    tile changes nothing else; closing the last tile leaves no tile, `root` null,
    the group and separator hidden, the pane empty, and no status message.
    Rejected: closing the active tile while other tiles remain leaves no folder
    open — close would then do two different things depending on position.
    Rejected: a confirmation dialog — a closed tile is one manager row click (or
    a scan from the add form) away.
17. **Close is a 16×16 badge on the tile's top-right corner, shown on hover or
    focus, plus `Backspace`/`Delete` on the focused tile.** Switching folders is
    the common action, so the tile stays a single 28×28 target and the close
    control appears only when the user points at or tabs to the tile. A wrapper
    `div.edge-tab-wrap` (the 36×28 slot: 28px tile, 8px badge overhang) holds the
    tile `button.edge-tab` and its sibling `button.edge-tab-close` with
    `aria-label` and `title` `Close {name}`. The badge is `opacity: 0` with
    `pointer-events: none` at rest, so it takes no click meant for the tile; it
    stays in the tab order and the accessibility tree, so `Tab` from the tile
    reaches it and it appears on `:focus-within`. A focused tile closes on
    `Backspace` or `Delete` — both, because Mac keyboards label only Backspace —
    with no modifier and `preventDefault()` so Backspace never acts as a
    navigation key; the tile advertises the pair, and the reorder pair, in
    `aria-keyshortcuts="Alt+ArrowUp Alt+ArrowDown Backspace Delete"`. Rejected: a close button always
    visible on every tile — 16px inside a 28px tile covers the right side of the
    letter or the top-right of the 22px icon, and the strip has no room for a
    second tile per folder. Rejected: a long-press or double-click to close — invisible and
    undiscoverable. Rejected: `Delete` alone — a Mac keyboard has no labelled
    Delete key. Rejected: closing only through the badge — a hover-only control
    leaves no keyboard path. Native buttons, no roving `tabindex`, no unmodified
    arrow-key movement: `Tab` walks the tiles. `Alt+↑`/`↓` on a focused tile
    moves it one position (decision 25) and is the one arrow-key binding in the
    group. Focus stays on the tile after activating it; after a close, focus
    goes to the tile now at the closed index (the next tile down), else the tile
    above, else `#manager-toggle`. The active tile is a solid `--accent` fill
    with an `--accent-fg` letter or glyph — the same filled workspace treatment
    as before, and deliberately not the manager row's `--row-selected` tint and
    2px accent bar. No new token; the badge is a `--surface` disc with a 1px
    `--border`.
18. **The edge strip widens to 56px and carries the open-folder tabs as 28px
    icon tiles with a close badge.** The 56px track is the narrowest that fits a
    28px tile, the 8px close-badge overhang to its right, the 4px focus ring
    around either, and a thin 11px scrollbar: `1px hairline + 11px scrollbar +
    4px padding + 36px tile slot + 4px padding = 56px`. The 36px slot is the
    28px tile plus the 8px the badge extends past its right edge; the group's
    4px padding holds the ring on either side, and the tile column sits 4px left
    of the strip's centre because the badge zone is on its right (the manager
    toggle and the separator carry the same 8px right margin, so one centreline
    runs through the whole strip). The tile is 28×28 with an 22px glyph and a
    `--text-base` (14px) letter: 4px larger than the 24px manager toggle and the
    other icon actions, because a single letter or glyph is the tile's whole
    label. Rejected: a 24px tile — its letter and glyph are too small to read at
    a glance. At 56px the strip is also a 56px touch height on mobile, where it
    turns horizontal.
19. **The edge tiles render `state.tabs` directly; there is no second list.**
    Order, membership, letters, icons, and the active folder all come from
    `state.tabs` and the one render key; a tile click calls `openTab(path)` on a
    folder that is not the active one and switches the rail to `files`, and a
    close badge click calls `closeTab(path)`. The tile carries the letter or icon;
    the full nickname is the tile's `title` and `aria-label` (`Show {name}`), and
    the close badge is named `Close {name}` with the same `title`. Rejected: a
    separate `edge_tabs` settings list — two lists would be two sources of
    truth. Each tile keeps `aria-current="true"` on the active one, so the
    button states what it does and the tooltip says which folder.
20. **A folder's icon is a letter by default, or one of thirty-two built-in
    icons, set per saved folder.** The default is the first character of the
    nickname (or of the folder's base name when no nickname matches),
    uppercased, drawn as text in the 28px tile. The built-in set is a fixed
    allowlist — `code`, `chip`, `book`, `chart`, `doc`, `image`, `folder`,
    `star`, `terminal`, `gear`, `waveform`, `bug`, `home`, `clock`, `wrench`,
    `database`, `calendar`, `camera`, `cloud`, `flask`, `globe`, `key`,
    `layers`, `link`, `lock`, `mail`, `music`, `puzzle`, `rocket`, `search`,
    `shield`, `video` — thirty-two line glyphs in the app's existing 1.4px
    stroke style (16px in the picker, 22px in the strip tile), defined once as
    SVG path data. The original eight keep their ids and their order; the next
    eight ids are appended after them (an embedded-systems folder set: a
    prompt, a cog, a scope trace, a defect, a home, a time, a tool, a store);
    the sixteen ids added in decision 26 follow `database` in table order. The
    choice is stored on the saved folder: `folders[].icon`, an id string from
    the allowlist or `null`/absent for the letter. Rejected: free-text or
    uploaded icons — they need a store, a sanitiser, and a size policy for the
    strip tile. Rejected: a per-path icon outside the saved list — a folder
    deleted from the manager would leave an icon nobody owns. Rejected: the
    original eight only — the user could not find one that means `terminal`,
    `board notes`, or `datasheets`; rejected: a larger set than thirty-two —
    the picker already needs nine rows at the 180px minimum, and past the
    three-row cap every extra tile is another scroll step. A tab whose folder
    is no longer saved uses the letter of its base name; it never has an icon.
21. **The icon is picked in the row editor with a radio group of glyph tiles
    and a preview tile.** The old native `<select>` listed only the option
    names, so the user could not see what any icon looked like; with
    thirty-two choices the popup would also be a long list of words. The
    picker is one `role="radiogroup"` box of 24×24 tiles — the letter option
    first, then one tile per allowlisted id showing its 16px glyph — inside
    the 140px edit form content. Native radios under their labels give a
    single tab stop for the group, arrow-key movement that also selects,
    `Space`, a click target the size of the tile, and the browser's checked
    state, so there is no custom keyboard handler and no roving `tabindex`. A
    tile's visible content is the glyph; its accessible name (an `sr-only`
    span inside the label) and its `title` are the option name
    (`Letter (D)`, `Code`, …, `Database`, `Calendar`, …, `Video`). The grid is
    `repeat(auto-fill, minmax(24px, 1fr))` at a 4px gap and 4px padding — 4
    columns at 180px, 8 at 280px, 16 at 520px — and caps at three rows
    (`max-height: 90px`) with vertical scroll, never horizontal. The letter
    plus the thirty-two icons is 33 tiles: nine rows at 180px and five at
    280px, both scrolled; three rows at 520px (16, 16, 1), which fit the cap
    exactly; and in the narrow drawer at a 360px viewport (9 columns) four
    rows, scrolled (decision 27). The letter in `Letter (D)` and
    the 24×24 preview tile beside the `Icon` label follow the nickname/path
    draft live, and the preview follows the checked tile: the user sees what
    the strip tile will say before saving. The add form is unchanged: a new
    folder starts on the letter default. Rejected: the native `<select>` —
    names only, which is the reported problem; rejected: a `<select>` with the
    glyph as an option's text — options are text, and a glyph alone is silent
    to a screen reader; rejected: a single `Icon` button opening a popup grid —
    no room at 180px (a 220px popover over a 180px sidebar covers the list it
    belongs to, the same reasoning as decision 9) and it needs a focus trap;
    rejected: visible option names under each tile — at 180px the picker is
    130px wide inside its border and padding, so a name column of about 40px
    leaves three columns and the 33 choices need eleven rows, more than the
    three-row cap shows; rejected: a button grid with roving `tabindex` — a
    second custom widget where native radios already give the group keyboard,
    arrow keys, and checked state. Rejected: showing the icon on the saved
    row — the row has 156px at the minimum width, and the row button's box
    holds two text lines already; the edge strip is where the icon is meant to
    be read.
22. **A manager row click opens that folder as a workspace and switches to the
    file rail.** The row's main button runs the same open path a tile click runs
    (`openTab(path)`): append the tile if absent, make it active, rescan, write
    `{ root, tabs, last_tool: null }`, clear the filter and the selection. On
    success it sets `data-active-rail="files"` and focuses that folder's tile —
    the clicked button is hidden by the switch, and the active tile is the one
    persistent statement of which folder is open. On a failed scan (the folder is
    gone) the manager stays open and the status line reports, as an Add failure
    does. The pencil and trash are sibling buttons and do not open the folder;
    the pencil still edits inline and the trash still deletes immediately.
    Rejected: switching to the file rail before the scan resolves — a failed scan
    would leave the user in an empty file rail with the manager one press away;
    rejected: keeping the manager open after a row click — the user asked for the
    folder's files, and a second press would only reveal the result.
23. **A tile click activates the folder and shows the file rail; the active tile
    with the file rail already open is a no-op, and a double-click on it closes
    the file rail.** Clicking a tile for a folder
    that is not active runs `openTab(path)` and sets the rail to `files`.
    Clicking the active tile while `files` is already shown does nothing at all —
    no rescan, no filter clear, no close. Double-clicking that same active tile
    (the gesture's first click landed on the already-active tile with `files`
    shown) toggles the file rail off (`rails.open("none")`); a double-click
    whose first click opened or switched a folder stays open. Clicking the
    active tile while
    `manager` or `none` is shown switches to `files` without a rescan, keeping
    the listing, the filter, and the open file. The double-click toggle is the
    one shortcut a tile offers for closing the rail; the manager toggle still
    closes it too. Rejected: re-scanning on an active tile click
    (the old rule) — one click silently dropped the open file and the filter and
    spent a request; refreshing the open folder is the reload button's job.
    Rejected: letting the active tile close the rail — a tile is not a
    disclosure, and the close badge already means "close this folder"; rejected:
    leaving the rail unchanged on any tile click — a user in the manager who
    clicks a tile expects that folder's files, not the manager still covering
    them. Amendment (decision 27): below 760px, tapping the active tile while
    the file drawer is open closes the drawer on the first tap (no double-tap on
    touch), and the double-click handler is inert there.
24. **Tiles reorder by native HTML5 drag and drop, using the home page's
    conventions and a marker in the gap between slots.** The dragged tile is a
    native drag source: `draggable="true"` on `button.edge-tab` only, never on
    the wrapper or the close badge. The drag payload is the project's custom
    MIME type, `application/x-webtools-tabs`, holding a JSON array with the one
    dragged path (`["/abs/path"]`), plus `text/plain` with the bare path; a drag
    or drop without the custom type is ignored. The drop position comes from the
    pointer against the slot midpoints, exactly as `home/dnd.js` does with card
    midpoints: on the group's computed `flex-direction` (`column` → the slot's
    vertical midpoint, `row` → its horizontal midpoint), so one `dropIndex` reads
    the axis the CSS is in and no second copy of the 760px breakpoint exists.
    The marker reuses the home class names on the neighbour slot —
    `.edge-tab-wrap.drop-before` and `.drop-after` — drawn as a 2px `--accent`
    bar inside the gap (28px wide, horizontal in the column; 2×28px, vertical in
    the row), and the dragged slot keeps its space and drops to 50% opacity
    (`.drag-source`, `body.dragging` for the grabbing cursor). The browser's own
    drag image is used; no custom `setDragImage`. Rejected: a pointer-event
    implementation (`pointerdown`/`pointermove`/`pointerup`) — it would
    reimplement the drag image, the click-versus-drag threshold, and autoscroll,
    and the group is already a scrolling container: a native drag over it
    autoscrolls near the top and bottom edges for free, whereas a pointer
    version would need its own edge zone and timer inside a 56px column.
    Rejected: a drag handle on the tile — there is no room in the 28px tile, and
    the tile itself is the drag source. Rejected: a `.drop-hover` outline on the
    group — every gap in the group is a valid drop, so a group box adds nothing,
    and a 1px dashed outline at the 4px offset has no room inside the 56px strip.
    Rejected: touch drag — native HTML5 drag and drop does not run on touch, as
    on the home page; the keyboard path below is the accessible route. Rejected:
    reordering the saved `folders` list — the tiles are `tabs`; `folders` keeps
    its own order.
25. **`Alt+↑`/`Alt+↓` on a focused tile moves it one position, and both paths
    share one reorder write.** With a tile focused, `Alt+↑` and `Alt+↓` (no
    `Ctrl`/`Meta`/`Shift`, key repeat ignored, `preventDefault()` always —
    boundary included, so the browser's own Alt+arrow action never runs) move
    that entry one slot and save `{ root, tabs }` through the existing settings
    write. Only the vertical pair is bound, at every width: the horizontal row
    at ≤760px still moves with `Alt+↑`/`↓`, and `Alt+←`/`→` are not bound — on
    home the horizontal pair moves a card to another section, which has no
    meaning for a flat tab list. At the first tile `Alt+↑` and at the last tile
    `Alt+↓` are no-ops: no state change, no write, no message. The active tile
    keeps `aria-current="true"` and `.is-active`; both come from `root === path`,
    not from position, so a reorder never moves the active marker to another
    folder. A drag drop writes the same shape: `{ root, tabs }`, no `last_tool`
    change. A failed write restores the previous order and reports in the status
    line, the same path the close and open writes already use. Rejected:
    unmodified arrow keys — `Tab` is the group's navigation model (decision 17)
    and unmodified arrows belong to scroll and the browser; rejected: a
    dedicated move-mode or menu — a second interaction model for one list;
    rejected: `Alt+←`/`→` as a second pair — the same result twice and a meaning
    that would change with the viewport; rejected: no write until the next open —
    the order follows the user like `tabs` already does, and a reload would
    silently discard the move.
26. **The built-in icon allowlist expands from sixteen to thirty-two, with
    sixteen ids appended after `database`.** A folder name usually says what
    the folder holds, not an embedded-systems artefact, so the added set is
    general folder types plus the engineering ones the first sixteen lacked:
    `calendar`, `camera`, `cloud`, `flask`, `globe`, `key`, `layers`, `link`,
    `lock`, `mail`, `music`, `puzzle`, `rocket`, `search`, `shield`, `video` —
    schedules, captures, sync, tests and experiments, web and network, signing
    keys, PCB layers, references, secrets, mail, audio, plugins, releases,
    investigation, safety, and demos. The existing sixteen ids and their order
    are unchanged, so every saved `folders[].icon` keeps its meaning; the new
    ids are appended in table order and the picker tile order follows the same
    table. The picker cap stays `max-height: 90px` (three rows): the letter
    plus 32 icons is 33 tiles — nine rows at 180px and five at 280px, both of
    which scroll; three rows (16, 16, 1) at 520px, which fit the cap exactly
    with no scrollbar; and nine columns (four rows, scrolled) in the 304px
    narrow drawer at a 360px viewport (decision 27). Rejected: replacing or
    reordering an original id — an existing saved icon would change meaning;
    rejected: a grouped or searchable picker — a second interaction model and
    more chrome for a one-tab-stop grid; rejected: keeping sixteen — common
    folders fell back to a letter tile while the picker had room for more.
27. **Below 760px the sidebar is an overlay drawer over the pane, not a stacked
    row.** The open rail is absolutely positioned inside `.layout` under the
    56px strip, from the strip to the bottom, with width
    `min(360px, calc(100vw - var(--handle-w)))`, the shared `--shadow`, and a
    scrim button (`#rail-scrim`) covering the pane to its right. The pane keeps
    the full height under the strip in every state, so the drawer never
    compresses the document; while a drawer is open the pane is `inert` (not
    focusable or readable behind the scrim). The drawer starts closed on load
    when a stored rail choice exists; a first visit (no stored value) resolves
    the default `manager`, opens the drawer, and stores `manager` as usual, so
    the next load boots closed. **Narrow changes never write
    `webtools:active-rail`:** opening, toggling, the scrim, `Escape`,
    tapping the active tile, and choosing a file are all transient on narrow,
    and the key stays the desktop choice; leaving the narrow range applies the
    stored value. Choosing a file closes the drawer when the probe succeeds and
    moves focus to the tool iframe; a failed probe leaves the drawer open with
    focus on the row; the `restore()` call (`selectTool(last, { persist: false
    })`) neither closes the drawer nor moves focus. On narrow, tapping the
    active tile while the file drawer is open closes the drawer on the first
    tap (`event.detail <= 1`, keyboard activation included); later taps and the double-click handler are
    inert (the desktop keeps the no-op click plus the double-click close).
    `createRails` gains `narrow: { query, inert, scrim }` and `isNarrow()`, plus one
    `matchMedia` listener that closes the drawer on entering the narrow range
    (moving focus to the manager toggle if focus was inside the drawer or
    scrim), reapplies the resolved stored value on leaving it, and toggles the
    `inert` attribute. Rejected: keeping the rail in the flex column — its 45%
    cap is 288px of a 640px phone and leaves a 300px pane, while the rail is
    navigation, not content; rejected: a full-width swap with no scrim — no
    visible way back and the document loses all context; rejected: a bottom
    sheet — it still eats height; rejected: booting the narrow page from the
    stored open rail — a returning phone user lands with the drawer covering
    the document; rejected: letting narrow interactions persist — a phone
    dismissal would change the desktop sidebar.
28. **Each sidebar opens with one shared header: its title and a close
    button.** Both asides get the same first child, `header.sidebar-header`, with
    an `h2.sidebar-title` naming the sidebar (`Folder manager`, `Files`) and a
    24×24 icon-only `button.sidebar-close` named `Close the folder manager` /
    `Close the file list`. One `.sidebar-header` rule set serves both asides, so
    the two tops cannot drift apart; the header is the one place inside a rail
    that carries a close control. The files title is the existing
    `#rail-heading` element, moved into the header and keeping its id so the
    list's `aria-labelledby` keeps working: it shows the open workspace's name
    — the same label as its edge tile, the folder's nickname or the base name
    of its path — and `Files` when no folder is open. The count suffix is
    dropped from the title; the truncated-list footer still reports the limit.
    The sort select leaves the old heading row for its own
    `.rail-sort-row` directly under the filter row. Closing from the header is
    `data-active-rail="none"` — persisted on desktop, never written on narrow —
    and moves focus to `#manager-toggle`, the same target as the scrim and
    `Escape`. The edge strip is unchanged and remains the reopen control for
    both sidebars; the header close is not a toggle and has no
    `aria-expanded`. Rejected: a close control only in the narrow drawer — two
    different ways to close, and the desktop has the same need at 180px; rejected:
    a separate title element per sidebar with different classes — the header,
    title, and button are one component (decision 11); rejected: keeping the
    sort select in the title row — at 180px the inner width is 156px and the
    workspace name + the 24px close + the select (up to 50% = 78px) + gaps do
    not fit, so either the title or the select clips; rejected: using the
    existing edge-strip toggle as the only close — it sits outside the sidebar,
    at the far edge of the screen, while the title row is already the natural
    place to close what is open.

## Layout

```text
main.layout  — 4 tracks; the open sidebar is one track, the shared resizer the next
├─ div.edge-strip                    56px, manager toggle + sep + #edge-tabs  always present
│  ├─ button#manager-toggle          24×24
│  ├─ div.edge-sep                   20×1 hairline, hidden with no tabs
│  └─ div#edge-tabs.edge-tabs        role="group", .edge-tab-wrap × n, scrolls
│     └─ div.edge-tab-wrap           36×28: button.edge-tab 28×28 + button.edge-tab-close 16×16
├─ aside.sidebar.folder-manager      180–520px, default 280 ┐ only in `manager`
│  └─ header.sidebar-header          shared: title + close button (decision 28)
├─ aside.sidebar.rail                180–520px, default 280 ┤ only in `files`
│  └─ header.sidebar-header          shared: title + close button (decision 28)
├─ div#rail-resizer.rail-resizer       6px                 ┘ hidden in `none`
├─ button#rail-scrim.rail-scrim       narrow only: closes the drawer over the pane
└─ section.pane                      rest                  always present
   ├─ div#pane-header.pane-header    hidden when no file is selected
   └─ div.pane-body                  iframe or empty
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

/* the manager ships open (from .sidebar); the file rail starts closed */
.rail { display: none; }
#rail-resizer { display: block; }

body[data-active-rail="files"] .rail { display: flex; }
body[data-active-rail="files"] .folder-manager { display: none; }
body[data-active-rail="none"] .folder-manager,
body[data-active-rail="none"] .rail,
body[data-active-rail="none"] #rail-resizer { display: none; }

/* the scrim exists only in the narrow media block (Responsive) */
.rail-scrim { display: none; }
```

- Markup: `class="sidebar folder-manager"` and `class="sidebar rail"`. The
  shared `.sidebar` class carries the whole box — flex column, padding, gap,
  surface, right hairline — and each variant carries only its own children. No
  property is declared twice for the two asides.
- `--rail-w` is the one width token for both: `280px` default, `180px` min,
  `520px` max. It sits in the layout block of `tokens.md`; there is no second
  width token. `--rail-grip` (6px) is the single resizer track.
- The default rules, with no attribute, are the `manager` state. That is also
  what the template ships (`#manager-toggle` with `aria-expanded="true"` and
  `Hide the folder manager`), so the first paint before the module runs is
  already right. A stored `files` or `none` is repainted once by `rails.init()`
  — at most one frame of the manager, and only for a returning user who chose
  the other state.
- Grid auto-placement does the rest: `display: none` removes a sidebar and, in
  `none`, the resizer; the remaining items fill the four tracks in DOM order
  (strip, open sidebar, resizer, pane). No `grid-area`, no per-state `order`,
  and no empty track left behind.
- The hiding rules must come after the `.sidebar` block: `.sidebar` sets
  `display: flex`, so a later `.rail { display: none }` wins on equal
  specificity and the file rail is closed on first paint. The manager needs no
  rule of its own: it is the default state, so `.sidebar` alone shows it, and
  only the `none` rule hides it.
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

At 1280px the split is the same in both states: 56 + 280 + 6 + **938px pane**. At
1024px the pane is 682px. Below 760px the layout stacks (see Responsive).

`files` — the file rail open, the manager absent:

```text
┌───┬──────────────────────────────┬───────────────────────────────────────────┐
│ ▣ │ Design tools              × │ adc/scope.html  [Full screen] [Copy] [New…]│
│ ─ │ [Filter files…           ⟳ ] │                                           │
│ D │                     [Name ▾] │            sandboxed iframe               │
│ F │ scope.html (adc)             │                                           │
│ ◆ │ index.html                   │                                           │
│   │ panel.html (ui)              │                                           │
└───┴──────────────────────────────┴───────────────────────────────────────────┘
  ▣ folder-manager toggle (dimmed)    ─ separator
  D active tile (accent fill)   F inactive   ◆ inactive, built-in icon
  A tile's close × badge shows only while the tile is hovered or focused.
  The sidebar header row: title left, × close button right (Sidebar header).
  ⟳ is the reload icon button at the right end of the filter row; the sort
  select sits on its own row under it, right-aligned.
```

`manager` — the folder manager open, the file rail absent (the first-visit
default):

```text
┌───┬──────────────────────────────┬───────────────────────────────────────────┐
│ ▣ │ Folder manager             × │ adc/scope.html  [Full screen] [Copy] [New…]│
│ ─ │ [/mnt/projects/webapp      ] │                                           │
│ D │ Nickname (optional)          │            sandboxed iframe               │
│ F │ [Design tools  ] [ Add ]     │                                           │
│ ◆ │ SAVED FOLDERS                │                                           │
│   │ ┃Design tools         ✎ ⌫    │                                           │
│   │ │/mnt/…/docs/design          │                                           │
│   │  Firmware             ✎ ⌫    │                                           │
└───┴──────────────────────────────┴───────────────────────────────────────────┘
  ▣ folder-manager toggle (open)      ─ separator
  The row's name/path box is a button that opens the folder and switches to the
  file rail; the edge tiles stay in the strip in every rail state.
  The header row is shared with the file rail: title left, × close right.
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

| Sidebar | Inner | Header | Header title | Filter row | Filter input | Sort row | List row text |
| --- | --- | --- | --- | --- | --- | --- | --- |
| 180px (min) | 156px | 156px | 124px | 156px | ~124px | 156px | 156px |
| 280px (default) | 256px | 256px | 224px | 256px | ~224px | 256px | 256px |
| 520px (max) | 496px | 496px | 464px | 496px | ~464px | 496px | 496px |

- At 180px the add group's nickname input is ~81px: `Nickname (optional)` never
  wraps because its label spans both columns, and Add keeps its label because the
  grid is `minmax(0, 1fr) auto`. Nicknames are short by design (`Firmware`,
  `Design tools`), so the floor stays usable; no horizontal scroll at any width.
- At 180px the filter row is 156px: the filter input keeps ~124px (its
  `Filter files…` placeholder fits) and the 24px reload button sits 8px to its
  right. The row is the filter's height (36px), so the 24px button adds nothing.
- The header row is the same in both sidebars: inner width minus the 24px close
  button and the 8px gap leaves the title its column (124px at 180px).
  `Folder manager` needs ~100px and `Design tools` ~75px, so neither truncates
  at the 180px floor; a longer nickname or path base ellipsises on one line.
- The sort row is its own row, full inner width, with the select capped at 50%
  (78px at 180px) and right-aligned. There is no room for the reload button
  there; that is why it sits in the filter row (decision 12).
- The manager row's open button is the `minmax(0, 1fr)` column: 156 − 4 (gap) −
  52 (two 24px actions + 4px gap) = 100px at 180px, so the name and path inside
  still ellipsise on one line each.
- Only the open sidebar's width is in the layout, and the pane absorbs the
  difference. There is no second width to restore, so switching sidebars is a
  swap of contents at a fixed width, with no jump in the pane.
- Below 760px the width drops out; the open sidebar is full width and the
  resizer is hidden. The stored width applies again above the breakpoint.

## Collapse controls

```html
<div class="edge-strip">
  <button type="button" id="manager-toggle" class="edge-toggle"
          aria-controls="folder-manager" aria-expanded="true"
          aria-label="Toggle the folder manager" title="Hide the folder manager">
    <svg class="edge-icon" viewBox="0 0 16 16" width="16" height="16"
         aria-hidden="true" focusable="false">…</svg>
  </button>
  <div class="edge-sep" role="separator" hidden></div>
  <div id="edge-tabs" class="edge-tabs" role="group" aria-label="Open folders"
       hidden></div>
</div>
```

```css
.edge-strip { display: flex; flex-direction: column; align-items: center;
  gap: var(--space-1); width: var(--handle-w); padding: var(--space-2) 0;
  background: var(--surface); border-right: 1px solid var(--border); }
.edge-toggle { display: flex; align-items: center; justify-content: center;
  width: 24px; height: 24px; padding: 0; border: 0; margin-right: var(--space-2);
  border-radius: var(--radius-sm); background: transparent;
  color: var(--text-muted); }
.edge-toggle:hover { color: var(--text); background: var(--row-hover); }
.edge-toggle[aria-expanded="false"] .edge-icon { opacity: 0.55; }
.edge-icon { width: 16px; height: 16px; fill: none; stroke: currentColor;
  stroke-width: 1.4; stroke-linecap: round; stroke-linejoin: round; }
.edge-toggle .edge-icon { width: 20px; height: 20px; }
.edge-sep { flex: 0 0 auto; width: 20px; height: 1px;
  margin-right: var(--space-2); background: var(--border); }
.edge-sep[hidden] { display: none; }
```

- The strip holds one toggle, `#manager-toggle`, and there is **no**
  `#rail-toggle`: the file rail is opened by choosing a folder (edge tile, manager
  row, add form, `/`) and closed by its header close button (Sidebar header) or
  by this toggle via `files` → `manager`.
- The strip is the one collapse control that survives a closed rail: it is how a
  closed sidebar comes back. Each open sidebar also carries a header close
  button (`button.sidebar-close`, Sidebar header, decision 28) that sets `none`
  from either rail; it is not a toggle and never reopens.
- The template ships the default state in its attributes: manager
  `aria-expanded="true"` with `Hide the folder manager`. That matches the
  stylesheet default (`manager`), so the page is correct before the module runs.
- Order in the DOM is toggle, separator, then `#edge-tabs`. Reading order and tab
  order therefore go top to bottom (left to right on the phone strip) across the
  screen. The separator and the group ship `hidden` and empty: at first paint no
  tab exists, and the first render fills them.
- The dimmed icon uses `[aria-expanded="false"]`, not the body attribute: one
  visual source of truth for the button, and it works before JS runs.
- The strip is 56px wide (`--handle-w`). One hairline (1px), one thin scrollbar
  (≤11px), the group's 4px padding on each side, and the 36px tile slot add up
  to 56: `1 + 11 + 4 + 36 + 4`. The slot is the 28px tile plus 8px of
  close-badge overhang on its right (Edge-strip folder tabs).
- The 36px slot has its 8px overhang on the right only, so the tile column sits
  4px left of the strip's centre. The toggle and the separator carry
  `margin-right: var(--space-2)` (8px): `align-items: center` centres each
  button's 32px margin box, which puts the toggle box, the separator, and every
  tile on that one centreline. Do not drop the margin — without it the toggle
  centres in the strip and reads 4px right of the tile column.
- `.edge-sep` starts a new block in the strip: `width: 20px`, `height: 1px`,
  `--border`. It is decorative structure, so `role="separator"` carries the
  meaning and it has no text. It is hidden whenever `#edge-tabs` is hidden.

### Edge-strip folder tabs

The one rendering of the open-folder tab list (decisions 15, 17, 18, 19, 23,
24, and 25). Below the manager toggle and the separator, inside the
always-visible strip, in the same order as `state.tabs`, top to bottom — the
user's order, changed by a drag or `Alt+↑`/`↓` (Reordering the tabs). Each entry
is a 36×28 slot: the 28×28 tile on the left and a 16×16 close badge on its
top-right corner that shows while the slot is hovered or holds focus.

```html
<div id="edge-tabs" class="edge-tabs" role="group" aria-label="Open folders">
  <div class="edge-tab-wrap">
    <button type="button" class="edge-tab is-active" draggable="true"
            data-path="/mnt/projects/webapp/docs/design"
            aria-current="true" aria-label="Show Design tools" title="Design tools"
            aria-keyshortcuts="Alt+ArrowUp Alt+ArrowDown Backspace Delete">D</button>
    <button type="button" class="edge-tab-close"
            data-path="/mnt/projects/webapp/docs/design"
            aria-label="Close Design tools" title="Close Design tools">
      <svg class="folder-icon" viewBox="0 0 16 16" width="10" height="10"
           aria-hidden="true" focusable="false">
        <path d="M4.5 4.5l7 7"/><path d="M11.5 4.5l-7 7"/>
      </svg>
    </button>
  </div>
  <div class="edge-tab-wrap">
    <button type="button" class="edge-tab" draggable="true"
            data-path="/mnt/projects/webapp/firmware"
            aria-label="Show Firmware" title="Firmware"
            aria-keyshortcuts="Alt+ArrowUp Alt+ArrowDown Backspace Delete">
      <svg class="edge-icon" viewBox="0 0 16 16" width="16" height="16"
           aria-hidden="true" focusable="false">
        <path d="M5 5h6v6H5z"/>
        <path d="M6.5 5V3M9.5 5V3M6.5 13v-2M9.5 13v-2M5 6.5H3M5 9.5H3M13 6.5h-2M13 9.5h-2"/>
      </svg>
    </button>
    <button type="button" class="edge-tab-close"
            data-path="/mnt/projects/webapp/firmware"
            aria-label="Close Firmware" title="Close Firmware">
      <svg class="folder-icon" viewBox="0 0 16 16" width="10" height="10"
           aria-hidden="true" focusable="false">
        <path d="M4.5 4.5l7 7"/><path d="M11.5 4.5l-7 7"/>
      </svg>
    </button>
  </div>
  <div class="edge-tab-wrap">
    <button type="button" class="edge-tab" draggable="true"
            data-path="/mnt/projects/webapp/board/bringup"
            aria-label="Show Board bring-up notes for the rev C layout"
            title="Board bring-up notes for the rev C layout"
            aria-keyshortcuts="Alt+ArrowUp Alt+ArrowDown Backspace Delete">B</button>
    <button type="button" class="edge-tab-close"
            data-path="/mnt/projects/webapp/board/bringup"
            aria-label="Close Board bring-up notes for the rev C layout"
            title="Close Board bring-up notes for the rev C layout">
      <svg class="folder-icon" viewBox="0 0 16 16" width="10" height="10"
           aria-hidden="true" focusable="false">
        <path d="M4.5 4.5l7 7"/><path d="M11.5 4.5l-7 7"/>
      </svg>
    </button>
  </div>
</div>
```

```css
.edge-tabs { flex: 1 1 auto; min-height: 0; width: 100%; box-sizing: border-box;
  display: flex; flex-direction: column; align-items: center;
  gap: var(--space-1); padding: 4px;
  overflow-y: auto; overflow-x: hidden; scrollbar-width: thin;
  scroll-padding: var(--space-1); }
.edge-tabs[hidden] { display: none; }

/* the slot: 28px tile on the left, 8px of close-badge overhang on the right */
.edge-tab-wrap { position: relative; flex: 0 0 auto; display: flex;
  width: 36px; height: 28px; }

/* one tile rule for the strip tabs, the icon picker options, and the edit-form preview */
.edge-tab, .folder-icon-preview, .icon-option-glyph { display: flex;
  align-items: center; justify-content: center; width: 24px; height: 24px;
  padding: 0; border: 0; border-radius: var(--radius-sm);
  background: transparent; font-size: var(--text-sm);
  font-weight: var(--weight-medium); line-height: 1; text-transform: uppercase; }

.edge-tab { flex: 0 0 auto; width: 28px; height: 28px;
  font-size: var(--text-base); color: var(--text-muted); }
.edge-tab .edge-icon { width: 22px; height: 22px; }
.edge-tab:hover { background: var(--row-hover); color: var(--text); }
.edge-tab.is-active { background: var(--accent); color: var(--accent-fg); }

/* close badge: hidden at rest, shown on the slot's hover or focus-within */
.edge-tab-close { position: absolute; top: 0; right: 0; display: flex;
  align-items: center; justify-content: center; width: 16px; height: 16px;
  padding: 0; border: 1px solid var(--border); border-radius: 50%;
  background: var(--surface); color: var(--text-muted); line-height: 1;
  opacity: 0; pointer-events: none; }
.edge-tab-close .folder-icon { width: 10px; height: 10px; stroke-width: 1.8; }
.edge-tab-wrap:hover .edge-tab-close,
.edge-tab-wrap:focus-within .edge-tab-close { opacity: 1; pointer-events: auto; }
.edge-tab-close:hover { background: var(--row-hover); color: var(--text); }
.edge-tab-close:focus-visible { outline: 2px solid var(--focus-ring);
  outline-offset: 2px; box-shadow: 0 0 0 4px var(--surface); }

/* reorder: grab cursor, dragged slot at 50%, insertion bar in the gap */
.edge-tab[draggable="true"] { cursor: grab; }
body.dragging .edge-tab { cursor: grabbing; }
.edge-tab-wrap.drag-source { opacity: 0.5; }
.edge-tab-wrap.drop-before::before,
.edge-tab-wrap.drop-after::after { content: ""; position: absolute; left: 0;
  width: 28px; height: 2px; border-radius: 1px; background: var(--accent);
  pointer-events: none; }
.edge-tab-wrap.drop-before::before { top: -3px; }
.edge-tab-wrap.drop-after::after { bottom: -3px; }
```

- One `div.edge-tab-wrap` per entry in `state.tabs`, in the same order: the
  first open folder is the top slot. The wrapper is the 36×28 tile slot — the
  28×28 `button.edge-tab` on the left, the 16×16 `button.edge-tab-close`
  absolutely at the slot's top-right. The badge covers the tile's right 8px for
  its top 16px and overhangs the tile's right edge by 8px into the slot's own
  overhang; it never leaves the slot. The wrapper is layout and hover scope
  only: both buttons carry `data-path`, the wrapper carries nothing.
- `aria-label="Show {name}"` names the action and the folder; `title` is the
  nickname, so the tooltip and the button agree. The active tile carries
  `aria-current="true"`; the others carry no `aria-current` attribute at all.
  `.is-active` and `aria-current` come from the one test
  `state.root === path`. The tile also carries
  `aria-keyshortcuts="Alt+ArrowUp Alt+ArrowDown Backspace Delete"` (decisions 17
  and 25) and the attribute `draggable="true"` (decision 24). The close badge
  carries no `draggable` attribute; a drag never starts from the badge.
- The letter is the first character of the entry's label — the nickname, or
  `baseName(path)` when the folder is no longer saved — uppercased with
  `Array.from(label)[0]` and `toUpperCase()`. An id from the icon allowlist
  (see Folder icon) replaces the letter with an 22px `.edge-icon` SVG (the
  `.edge-tab .edge-icon` rule; the `width="16"` attribute the render writes is
  overridden by it). The SVG is `aria-hidden` and `focusable="false"`; the
  button's `aria-label` is the name.
- The tile is 28×28 in every state — 4px larger than the 24px manager toggle,
  pencil, trash, and reload button, because a letter or glyph is the tile's
  whole label; the glyph is 18px. The letter is `--text-base` (14px) at
  `--weight-medium`, uppercased by JS and by `text-transform` (the CSS alone is
  not relied on for the name; `aria-label` is). No border and no shadow in any
  state.
- Inactive: transparent background, `--text-muted` letter or glyph; hover
  `--row-hover` background and `--text` — a quiet neutral step. Active: solid
  `--accent` fill with `--accent-fg` letter or glyph and the tile's
  `--radius-sm` corners: one filled block in the strip, unmistakable beside the
  quiet tiles, and never equal to the hover step. The `.is-active` rule comes
  after `:hover`, so the active tile keeps its fill under the pointer. The fill
  is not the manager row's marker: the manager keeps its `--row-selected` tint
  and 2px accent bar, so the two never read as the same thing. Contrast:
  `--accent-fg` on `--accent` is 5.2:1 in the light theme and 7.5:1 in the dark
  theme. No disabled state, no loading state, no per-tile error mark: a folder
  that fails to scan is reported on the status line as before, and the tile
  stays clickable.
- Hover is three things and none of them is the active fill: the tile's
  `--row-hover` + `--text`; the close badge appearing (an opaque `--surface`
  disc with a 1px `--border` and a `--text-muted` × — the same disc on an
  active and an inactive tile, so it reads over the `--accent` fill and over
  the strip alike); and the badge's own `--row-hover` + `--text` while the
  pointer is on it. No transition: the badge is shown or hidden in one step, so
  no reduced-motion rule is needed.
- The badge at rest is `opacity: 0; pointer-events: none`. It is **not**
  `visibility: hidden` or `display: none`: it stays in the tab order and in the
  accessibility tree, so `Tab` from the tile reaches it and it appears as it
  takes focus (`:focus-within` on the slot). With `pointer-events: none` while
  hidden it never takes a click meant for the tile; once the slot is hovered or
  focused it is the top layer and its 16×16 box (the visible disc is the hit
  target) closes that folder. The badge covers the tile's top-right 8×16: the
  centred letter (14px) is untouched; an 22px icon glyph loses its top-right
  3×11 while the badge is shown.
- The × glyph is the shared two-path cross (`M4.5 4.5l7 7`, `M11.5 4.5l-7 7`) in
  the 16-unit viewBox at 10px, with `stroke-width: 1.8` so it stays legible at
  that size. It is `aria-hidden` and `focusable="false"`: the badge's
  `aria-label` carries the meaning. `title` is the same word (`Close {name}`).
- Clicking the badge calls `closeTab(path)`; see Closing a tab. Closing never
  needs a confirmation and is not a danger colour: a closed tile is one click on
  its manager row away (or a scan from the add form).
- Shortcut: with focus on a tile, `Backspace` or `Delete` (no `Ctrl`/`Meta`/`Alt`/`Shift`)
  calls `closeTab(dataset.path)`. The handler is delegated on `#edge-tabs` and
  accepts only an event whose target is `.edge-tab` — the badge closes with the
  native button keys (`Enter`/`Space`), not the shortcut — and calls
  `preventDefault()` so Backspace never triggers navigation. Both keys are
  bound because Mac keyboards label only Backspace (decision 17).
- Reorder: drag a tile to a new position, or with a tile focused press `Alt+↑`
  or `Alt+↓` (no `Ctrl`/`Meta`/`Shift`, repeat ignored) to move it one slot; both
  paths edit the same `tabs` list and save `{ root, tabs }` (Reordering the
  tabs). The tile slot keeps its size while dragging (`.drag-source` is opacity
  0.5), and `.drop-before`/`.drop-after` on a `.edge-tab-wrap` draws the
  insertion bar in the gap.
- Focus on the tile is the shared 2px `--focus-ring` outline with 2px offset,
  drawn outside the 28×28 box on `--surface`; the tile's ring sits in the slot's
  4px left margin and the group's 4px padding, so it is never clipped and never
  painted on the active fill.
- Focus on the badge is the same outline and offset with a 4px `--surface`
  halo (`box-shadow: 0 0 0 4px var(--surface)`). The halo is painted under the
  outline, so the ring sits on `--surface` even where the badge overlaps the
  active tile's `--accent` fill; its total extent is still 4px, inside the
  slot's 8px overhang and the group's right padding.
- Overflow: `overflow-y: auto; overflow-x: hidden; scrollbar-width: thin`, width
  100% of the strip's inner track, `padding: 4px`. Many folders scroll the
  group, not the strip: the manager toggle stays where it is. The group is
  `flex: 1 1 auto; min-height: 0` so it takes the remaining height and scrolls
  inside it. The 4px padding holds the ring around the first and last tile and
  the badge's halo; `scroll-padding: var(--space-1)` keeps both clear of the
  scrollport while scrolling. With a scrollbar drawn the content is 36px wide
  and the slot fills it exactly (tile ring flush left, badge halo flush right);
  with no scrollbar the slot centres in the 47px track. When the active path
  changes (and differs from the one painted last), its tile scrolls into view
  with `scrollIntoView({ block: "nearest", inline: "nearest" })` — instant, no
  smooth behaviour, so no reduced-motion rule. Not on every render.
- Empty: `#edge-tabs` and `.edge-sep` are both `hidden` (`display: none`), so an
  instance with no tabs shows exactly the manager toggle and no gap or hairline
  for an absent list.
- Clicking a tile has three cases (decision 23, Switching by clicking a tile):
  - **Inactive tile** — `openTab(path)`: rescan through `GET /api/folder`, clear
    the filter and the selection, save `{ root, tabs, last_tool: null }`, and
    switch the rail to `files`.
  - **Active tile, `files` already shown** — nothing: no rescan, no filter
    clear, no close. The press is a no-op.
  - **Active tile, `manager` or `none` shown** — switch the rail to `files`
    without a rescan; the listing, filter, selection, and status are untouched.
  In every case focus stays on the clicked tile: `renderTabs` re-focuses the
  matching control by class and `data-path` after the rebuild (Rendering the
  tabs). The rail switch happens after the scan resolves (or immediately for
  the active tile) and sets `data-active-rail="files"`; the active tile keeps
  its solid `--accent` fill in every rail state.
- The group is `role="group" aria-label="Open folders"`, not a `<nav>`: it is a
  set of folder switchers beside the manager toggle in the same strip, not a
  landmark of its own. The group has no roving `tabindex` and no unmodified
  arrow keys (only the `Alt+↑`/`↓` reorder pair, decision 25); `Tab` walks tile →
  badge → next tile in list order. After a close, focus goes to the tile now at
  the closed index (the next tile down), else the tile above, else
  `#manager-toggle` (see Closing a tab).
- 360px: the strip turns horizontal (see Responsive); the group becomes a row,
  `overflow-x: auto; overflow-y: hidden; padding: 0 4px`, and scrolls the slots
  sideways. No wrap.

### Reordering the tabs

The tile order is the stored `tabs` list (decisions 24 and 25). A drag reorders
the visible slots; `Alt+↑`/`↓` on a focused tile moves it one slot. Both paths
call the same `moveTab(path, to)`: they change `tabs` only and leave `root`,
`folders`, `last_tool`, the file listing, the filter, the selection, and the
rail untouched.

#### Drag and drop

- **Drag source:** `button.edge-tab` only, with `draggable="true"` on the tile
  in the render. The wrapper and the close badge have no `draggable` attribute.
  The delegated `dragstart` on `#edge-tabs` checks `closest(".edge-tab")`; when
  the target is the badge, its SVG, or the group's gap, it calls
  `preventDefault()` and returns, so a drag never starts from the badge.
- **Payload:** `application/x-webtools-tabs` holding `JSON.stringify([path])` —
  a one-element array, the same shape `home/dnd.js` sends for apps — plus
  `text/plain` with the bare path. `effectAllowed = "move"`. A drag carries the
  custom type only when it started from a tile; `dragover`/`drop` ignore any
  drag without it (`hasPayload` checks `Array.from(transfer.types)`, as
  `home/dnd.js` does), so an app card, a file, or selected text dropped on the
  strip does nothing.
- **Drop index:** `dropIndex(group, clientX, clientY)` returns a slot index in
  `0..n` against the `.edge-tab-wrap` rectangles. The axis is read from the
  group's computed direction — `getComputedStyle(group).flexDirection ===
  "row"` compares `clientX` with the slot's horizontal midpoint, `column`
  compares `clientY` with its vertical midpoint — so the 760px breakpoint is
  not copied into JS. Inside a slot: before its midpoint → that index, after →
  index + 1. Before the first slot → `0`; after the last → `n`; in a gap or
  outside a slot's rect the nearest slot's midpoint decides. The same shape as
  `home/dnd.js` `dropIndex`.
- **Effective target:** `from = state.tabs.indexOf(path)` and `to = index >
  from ? index - 1 : index` — the slot index counts the dragged tile while it
  is still in the list. `to === from` is a **no-op**: a drop on the dragged
  tile itself, or in the gap directly before or after it, changes nothing, writes
  nothing, and shows no receipt; only the drag state is cleaned up. A drop
  before the first slot (`index 0`) and after the last (`index n`) are ordinary
  moves unless the dragged tile is already there.
- **Marker:** for the current drop index `i`, slot `i` gets `.drop-before` when
  `i < n`, and slot `n - 1` gets `.drop-after` when `i === n`. One marker at a
  time: `clearMarkers` removes both classes from every wrap before each mark.
  The bar is drawn by the wrap's `::before`/`::after` in the gap — 28×2px
  `--accent` at `top: -3px` / `bottom: -3px` in the column (the gaps are 4px),
  2×28px at `left: -4px` / `right: -4px` in the 8px row (flush with the group's
  4px padding at the ends, so it is never clipped). It is
  `pointer-events: none`, sits inside the group's 4px padding and
  `scroll-padding`, and needs no extra element. No `.drop-hover` on the group
  (decision 24).
- **Dragged slot:** `.edge-tab-wrap.drag-source` is `opacity: 0.5`; the slot
  keeps its 36×28 box, so the other tiles do not move while dragging and no
  layout animation is added. `body.dragging` sets the grabbing cursor on the
  tiles; a resting tile has `cursor: grab`. The browser's native drag image is
  used — no `setDragImage`, no custom ghost element.
- **Autoscroll:** the group is the scroll container (`overflow-y: auto`, the row
  at ≤760px `overflow-x: auto`), so a native drag near its top or bottom edge
  (left or right in the row) scrolls it — the browser's own drag autoscroll. No
  timer, no edge zone, no scroll loop. The manager toggle and separator stay
  put because they are outside the group.
- **Cancel:** `Esc` during a drag, or a drop outside the group, fires only
  `dragend`. The `dragend` listener removes `.drag-source`, both marker classes,
  and `body.dragging` and clears the drag state; no state changes and nothing is
  written. No `dragleave` handler, matching `home/dnd.js`: a marker may remain
  while the pointer is outside the group and is cleared on `dragend`.
- **A drag never clicks.** Current browsers do not fire a `click` after a drag
  that started; the tile's click handler also returns while the drag state is
  set (from `dragstart` to `dragend`), so a click that lands mid-drag cannot
  open the folder either. A press and release without movement is the browser's
  click and opens the folder as before (decision 23): the browser starts a drag
  only after its own movement threshold, so the click target stays whole. The
  close badge is a sibling of the tile, not a child, so its reveal, focus, and
  click are unaffected by the tile's `draggable`.
- **No file-list effect.** A reorder is not a folder open: no `GET /api/folder`,
  no `scan`, no filter clear, no selection change, no rail switch, no
  `last_tool` write.

#### Keyboard move

- `Alt+↑` moves the focused tile one slot up, `Alt+↓` one slot down. The handler
  is the delegated `keydown` on `#edge-tabs` (the one that already handles
  `Backspace`/`Delete`): it acts only when the event target is an `.edge-tab`,
  requires `altKey` with no `Ctrl`/`Meta`/`Shift`, ignores `event.repeat` (one
  write per press), and calls `preventDefault()` in every case — a boundary
  included, so the browser's own Alt+arrow action never runs.
- At the first tile `Alt+↑` and at the last tile `Alt+↓` are no-ops: no state
  change, no write, no message, focus stays on the tile.
- Only the vertical pair is bound, at every width: the horizontal row at
  ≤760px uses the same `Alt+↑`/`↓`. `Alt+←`/`→` are not bound (decision 25).
- After a move `set({ tabs: next })` rebuilds the group; `renderTabs` re-focuses
  the matching `.edge-tab[data-path]` after the rebuild, so focus follows the
  tile to its new position, and the moved tile is scrolled into view with
  `scrollIntoView({ block: "nearest", inline: "nearest" })` (instant). The next
  `Alt+↑`/`↓` moves the same folder; no second focus call is needed.
- The active tile keeps `.is-active` and `aria-current="true"`: both come from
  `state.root === path`, not from the index, so a moved active tile carries them
  at its new position and a moved inactive tile carries neither.

#### The reorder write

```text
reorderTabs(tabs, from, to):
  const next = [...tabs]
  const [moved] = next.splice(from, 1)
  next.splice(to, 0, moved)
  return next

moveTab(path, to):
  const from = state.tabs.indexOf(path)
  if (from < 0 || to < 0 || to >= state.tabs.length || to === from) return   // no-op
  const next = reorderTabs(state.tabs, from, to)
  const previous = state.tabs
  set({ tabs: next, error: null, notice: null })        // optimistic; the group rebuilds
  try {
    await client.saveSettings({ root: state.root, tabs: next })
    if (state.tabs === next) {
      set({ notice: `Moved ${label(path)} to position ${to + 1} of ${next.length}.` })
    }
  } catch (error) {
    if (state.tabs === next) {                          // a newer move already superseded this one
      set({ tabs: previous, error: "Could not save the tab order. Try again." })
    } else {
      set({ error: "Could not save the tab order. Try again." })
    }
  }
```

- **Payload:** `{ root, tabs }` only. `folders` keeps its own order, `root` does
  not change, and `last_tool` is not sent, so it is not changed. It goes through
  `client.saveSettings`, the existing queued settings write — no new endpoint,
  no backend change.
- **Optimistic, with rollback:** the tiles repaint in the new order at once. On
  a failed write the previous order is restored (`set({ tabs: previous })`
  rebuilds the group) and the status line reports `Could not save the tab order.
  Try again.` in `--danger` through the existing error path. The rollback is
  skipped when a newer move already replaced `state.tabs`, so a slow failure
  cannot undo a later success; only the error is shown.
- **Receipt:** on success the status line shows `Moved {name} to position {n} of
  {count}.` as a `notice` (non-error), naming the folder and the 1-based
  position; a drag and a keyboard move show the same words. The receipt is
  skipped when the list changed again before the write resolved.
- **Focus after a failed keyboard move:** the tile was the active element when
  the rollback `set` runs, so `renderTabs` re-focuses it at its old position.
  After a failed drag nothing had focus; the tiles keep their old order.

### Rail state

`body[data-active-rail="manager" | "files" | "none"]` is the single source of
truth. `rails.init()` sets it once at boot and every later change goes through
the shared `createRails` controller in `frontend/static/js/rails.js`
(`rails.open(name)`). No combination of this attribute shows both rails, and no
other rule hides or shows a rail.

| Value | Open rail | `#manager-toggle` |
| --- | --- | --- |
| `manager` (default) | folder manager | `aria-expanded="true"`, `Hide the folder manager` |
| `files` | file rail | `aria-expanded="false"`, `Show the folder manager` |
| `none` | neither | `aria-expanded="false"`, `Show the folder manager` |

- The manager toggle is the only toggle: it carries `aria-expanded="true"` only
  in `manager`, and its icon dims in `files` and `none` (the
  `[aria-expanded="false"]` rule). The sidebar header's close button (Sidebar
  header) is not a toggle and carries no `aria-expanded`; it sets `none` from
  either open rail.
- A closed rail is `display: none`. It is not in the layout, not in the tab
  order, and not in the accessibility tree. The one resizer is hidden with both
  in `none` and stays beside whichever aside is open in the other two states.
- `rails.open` does not touch the width: `--rail-w` and `webtools:rail-width`
  are unchanged by a switch, because both sidebars read the same value. The
  resizer's `aria-valuemin` / `aria-valuemax` / `aria-valuenow` stay `180` /
  `520` / the current width in every state.
- The controller is configured with **both** rails so `"files"` stays a valid
  state and `rails.open("files")` works, but only the manager has a toggle:

```js
const rails = createRails({
  rails: [
    {
      name: "manager",
      panel: "#folder-manager",
      toggle: "#manager-toggle",
      close: ".sidebar-close",
      showTitle: "Show the folder manager",
      hideTitle: "Hide the folder manager",
    },
    {
      name: "files",
      panel: "#tool-rail",
      toggle: null,
      close: ".sidebar-close",
      showTitle: "Show the file list",
      hideTitle: "Hide the file list",
    },
  ],
  resizer: "#rail-resizer",
  cssVar: "--rail-w",
  width: { step: 16 },
  storage: { active: "webtools:active-rail", width: "webtools:rail-width" },
  default: "manager",
});
```

- `rails.js` already reads a missing toggle as `null` (`document.querySelector`
  returns null for the absent `#rail-toggle`) and skips it in `apply()` and in
  the click-binding loop, so the files entry contributes no button and no
  handler. Its name still makes `"files"` a valid state. Do not add a hidden
  toggle element to satisfy the config. (The narrow drawer change later adds
  the `narrow` option to `rails.js`; see Narrow overlay drawer below.)
- `close` is the shared sidebar-header close button (decision 28). The
  controller resolves it inside the rail's panel (`panel.querySelector(close)`)
  and wires its click to `apply(NONE, true)` then `focusFirstToggle()`. The
  files entry has a `close` even though its `toggle` is null: closing is a
  separate control from toggling, and both entries name the same
  `.sidebar-close` class.
- The manager toggle handler stays the controller's: `active === "manager" ?
  "none" : "manager"`. That gives the toggle's three transitions: `files` →
  `manager` (swap), `manager` → `none` (close), `none` → `manager` (open). The
  two header close buttons and the narrow scrim add `manager` → `none` and
  `files` → `none`.
- Who calls `rails.open`: the manager toggle (via `rails.js`, persisted), the
  add form on success (`"files"`), a manager row click on success (`"files"`), a
  tile click (`"files"`), and `/` (`"files"`). Who closes: the manager toggle
  (`manager` → `none`), the header close button of the open rail
  (`"none"`, persisted on desktop), the narrow scrim and `Escape` (`"none"`,
  narrow only). Every desktop call persists. `boot` calls `rails.init()` once,
  which resolves the stored value and writes it back.
- No focus call in `rails.open`. The pressed toggle keeps focus because it never
  leaves the layout; opening a rail does not move focus into it. The exceptions
  are the paths whose trigger is hidden in the same step — add, manager row, a
  tile that also switches the rail keeps focus on the tile, and a header close
  button (hidden with the aside) moves focus to `#manager-toggle` — see Folder
  manager, Sidebar header, and Open-folder tabs.
- Nothing else in the app sets this attribute: not `renderAll`, not a
  breakpoint listener. `boot` calls `rails.init()` once, and that and the
  explicit `rails.open(...)` calls above are the only writers.
- **Narrow (≤760px): the same attribute drives an overlay drawer.** The CSS
  media block turns the open rail into an absolutely positioned panel under the
  strip with a scrim; there is no second state attribute and no second storage
  key. The controller is the only writer, with these narrow-only rules:
  - On narrow, `apply()` changes the body attribute and the toggle state but
    **never writes `webtools:active-rail`**. Opening, toggling, the scrim,
    `Escape`, tapping the active tile, and choosing a file leave the key as the
    desktop choice. The only narrow write is `init()` repairing a
    missing/invalid value to the resolved default (the first-visit write, which
    also opens `manager`).
  - On `init()`, if a valid stored value exists and the viewport is narrow, the
    drawer is applied as `none` (no write). A first visit (no/invalid stored
    value) applies `config.default` (`manager`), opens the drawer, and writes
    `manager`; the next load then boots closed.
  - A `matchMedia("(max-width: 760px)")` change listener: entering narrow
    applies `none` without writing, and moves focus to the manager toggle if
    focus was inside the open drawer or the scrim; leaving narrow applies the
    resolved stored value without writing. Both directions keep the pane's
    `inert` flag in sync (set whenever a narrow drawer is open, removed
    otherwise).
- `createRails` gains two optional pieces for this app, both inert when
  `narrow` is not configured: config
  `narrow: { query: "(max-width: 760px)", inert: ".pane", scrim:
  "#rail-scrim" }` and returned
  `isNarrow()` (the media query's current `matches`). `inert` names the element
  the controller toggles `inert` on while a narrow drawer is open. No
  `{ persist }` option on `open()`: persistence is a width rule, not a
  per-call one.

### Storage

One key, `webtools:active-rail`:

| Stored value | Meaning |
| --- | --- |
| `"manager"` | the folder manager is open |
| `"files"` | the file rail is open |
| `"none"` | neither rail is open |
| missing, empty, or any other string | treat as `"manager"` |

```js
const ACTIVE_RAIL_KEY = "webtools:active-rail";
const DEFAULT_ACTIVE_RAIL = "manager";
const LEGACY_RAIL_KEYS = ["webtools:manager-hidden", "webtools:rail-hidden"];
```

- `rails.js` owns the new key: `rails.init()` reads `webtools:active-rail`,
  accepts `manager`, `files`, or `none`, falls back to `config.default`
  (`"manager"`) for anything else, applies it with `{ persist: false }`, and
  writes the resolved value back. The app supplies the key names and the default
  in the `createRails` config.
- Narrow boot exception (decision 27): when the viewport matches the narrow
  query and the stored value is valid, `rails.init()` applies `none` and leaves
  the key untouched; a missing or invalid value still resolves to `manager`,
  opens the drawer, and writes `manager`. The stored value is the desktop
  choice and is what a resize above 760px applies. On narrow, no interaction
  writes this key.
- Legacy values are migrated once by the app before `rails.init()`, then
  deleted. The old pair of booleans has four combinations and each maps to
  exactly one value:

| `webtools:manager-hidden` | `webtools:rail-hidden` | Old view | Migrated to |
| --- | --- | --- | --- |
| unset | unset | never chosen | `manager` (the default) |
| `"0"` | `"0"` | both open | `manager` |
| `"0"` | `"1"` | manager only | `manager` |
| `"1"` | `"0"` | file rail only | `files` |
| `"1"` | `"1"` | neither | `none` |
| unset | `"1"` | manager only | `manager` |
| `"1"` | unset | file rail only | `files` |

"Both open" migrates to `manager` because that is the new default and the
manager now both adds and opens folders. The two "unset" rows are read as `"0"`
(open), which is the old desktop default; the old code made the manager's unset
value depend on the viewport, and that distinction is dropped on purpose — the
choice is now one value at every width. The **file rail only** row must be an
explicit `"files"` branch: with `DEFAULT_ACTIVE_RAIL = "manager"` a fall-through
to the default would migrate a user who had only the file rail visible into the
manager. Only the both-open and unset/unset rows use the default.

```js
// index.js — one-shot migration of the retired pair of rail flags, run before
// rails.init(). The read and the key names are app history; rails.js only knows
// the new key.
function legacyRailValue(managerHidden, railHidden) {
  const managerOpen = managerHidden !== "1";
  const railOpen = railHidden !== "1";
  if (managerOpen && !railOpen) {
    return "manager";
  }
  if (!managerOpen && !railOpen) {
    return "none";
  }
  if (!managerOpen && railOpen) {
    return "files";                       // explicit: not the new default
  }
  return DEFAULT_ACTIVE_RAIL;             // both open → manager
}

function migrateLegacyRails() {
  const stored = storageGet(ACTIVE_RAIL_KEY);
  const managerHidden = storageGet(LEGACY_RAIL_KEYS[0]);
  const railHidden = storageGet(LEGACY_RAIL_KEYS[1]);
  if (stored === null && (managerHidden !== null || railHidden !== null)) {
    storageSet(ACTIVE_RAIL_KEY, legacyRailValue(managerHidden, railHidden));
  }
  for (const key of LEGACY_RAIL_KEYS) {
    storageRemove(key);
  }
}
```

- `boot` calls `migrateLegacyRails()`, then `rails.init()`. `rails.init()`
  resolves the stored value (migrated or not), applies it, and writes it back.
  That write is what makes the migration one-shot and repairs an invalid stored
  value; it also means every browser has a stored choice after the first load,
  and no later default can move under the user.
- The migration never overwrites a valid stored `webtools:active-rail`; it only
  fills the key when `stored` is null.
- Every storage call is wrapped in `try/catch` and a failure is silent: a
  blocked `localStorage` must not stop the toggle from working for this page.
- The stored value is never derived from the viewport. Resizing writes nothing.

## Sidebar header

Both asides open with the same shared header (decision 28). It is the first
child of `.sidebar` in the template and the first stop inside the open sidebar
in the tab order.

```html
<header class="sidebar-header">
  <h2 class="sidebar-title">Folder manager</h2>
  <button type="button" class="sidebar-close"
          aria-label="Close the folder manager" title="Close the folder manager">
    <svg class="folder-icon" viewBox="0 0 16 16" width="14" height="14"
         aria-hidden="true" focusable="false">
      <path d="M4.5 4.5l7 7"></path>
      <path d="M11.5 4.5l-7 7"></path>
    </svg>
  </button>
</header>
```

The file rail ships the same block with a different title and name:

```html
<header class="sidebar-header">
  <h2 id="rail-heading" class="sidebar-title">Files</h2>
  <button type="button" class="sidebar-close"
          aria-label="Close the file list" title="Close the file list">
    <svg class="folder-icon" viewBox="0 0 16 16" width="14" height="14"
         aria-hidden="true" focusable="false">
      <path d="M4.5 4.5l7 7"></path>
      <path d="M11.5 4.5l-7 7"></path>
    </svg>
  </button>
</header>
```

```css
/* shared header: one rule set for both sidebars */
.sidebar-header { display: flex; align-items: center;
  justify-content: space-between; gap: var(--space-2); flex: 0 0 auto; }
.sidebar-title { margin: 0; min-width: 0; overflow: hidden;
  text-overflow: ellipsis; white-space: nowrap;
  font-size: var(--text-base); font-weight: var(--weight-medium);
  color: var(--text); }
/* .sidebar-close joins the shared 24×24 icon-action selector with
   .folder-edit, .folder-remove, .folder-reload (app.css): same box, hover,
   and focus ring */
```

- The header is one component. Both asides use the same `.sidebar-header`,
  `.sidebar-title`, and `.sidebar-close` rules and the same 24px icon-action
  box; no property is declared per sidebar. Padding and the 8px row gap come
  from `.sidebar`, so the header sits on the same 12px content edge as the
  manager form and the file list.
- The title is the visible name of what is open: `Folder manager` in the
  manager, and in the file rail the **open workspace's name** — the folder's
  nickname, or `baseName(path)` when it has none, the same label its edge tile
  carries (`tabLabel` in `ui.js`) — falling back to `Files` when no folder is
  open. The count suffix (`Files (12)`) is gone; the truncated list still says
  `Showing the first n files.` in `#rail-footer`. The file rail's `h2` keeps
  the id `rail-heading`, so `#tool-list`'s
  `aria-labelledby="rail-heading"` keeps naming the listbox from it. The
  manager's saved-list heading drops to `h3.rail-heading` (`Saved folders`):
  one `h2` per sidebar.
- The manager's `aside` keeps `aria-label="Folder manager"` and the file rail's
  keeps `aria-label="Files"`. The aside's accessible name is the stable
  landmark name; the `h2` is the visible title inside it and changes as folders
  open and close, which is exactly why the aside does not use
  `aria-labelledby` on it — a landmark name must not move under the user.
- The close button is the shared X glyph: two paths, 14px, `--text-muted` at
  rest, `--row-hover` + `--text` on hover, the shared 2px `--focus-ring` ring
  with 2px offset on focus. It is 24×24 — the same box as the strip toggle,
  pencil, trash, and reload — at the right end of the header.
- It is a **close** control, not a toggle: no `aria-expanded`, no `aria-controls`,
  and it never reopens. The edge strip stays the reopen path (the manager
  toggle or a tile). The close button ships in the markup for both sidebars
  because only the open sidebar's header is in the tab order and the
  accessibility tree (the closed aside is `display: none`).
- Behaviour: click (or `Enter`/`Space`) calls `close` on the rail controller.
  `rails.js` gains a `close` selector per rail in the config (resolved inside
  that rail's panel); its handler runs `apply("none", true)` and then focuses
  `#manager-toggle` (`focusFirstToggle()`), the same target as the narrow scrim
  and `Escape`. On narrow, `apply` does not write `webtools:active-rail`, so the
  close is transient like every other narrow dismissal. On desktop the close
  persists `none`.
- The edge strip toggle state follows automatically through `apply`: closing
  the manager sets `aria-expanded="false"` and `Show the folder manager`;
  closing the file rail leaves it `aria-expanded="false"`.
- Focus table: click `Close the folder manager` → `#manager-toggle`, active rail
  `none`; click `Close the file list` → `#manager-toggle`, active rail `none`.
  On narrow the drawer closes and the same focus target applies.
- States:

| State | Header |
| --- | --- |
| Open sidebar | Shown at the top of the aside; title left, close button right. |
| Closed sidebar | `display: none` with the aside: not in the layout, tab order, or accessibility tree. |
| Manager, 180px | Inner 156px: close 24px + 8px gap leaves 124px for `Folder manager` (~100px), which fits on one line; longer titles ellipsise. |
| File rail, 180px | Same 124px; `Design tools` (~75px) fits; a long nickname or path base ellipsises on one line, with the full name available as the active tile's `title`. |
| Narrow drawer | Same header inside the drawer; the close button sits at the drawer's top-right, above the filter row. |
| Dark theme | Existing tokens only: `--text`, `--text-muted`, `--row-hover`, `--focus-ring`. |

## Folder manager

```
aside#folder-manager.sidebar.folder-manager  aria-label="Folder manager"
├─ header.sidebar-header    h2.sidebar-title "Folder manager" + button.sidebar-close
├─ form.folder-add          path, nickname + Add, one error line
└─ section.saved
   ├─ h3.rail-heading       "Saved folders"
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
  The header is the shared `.sidebar-header` block above; the manager adds no
  header rule of its own.
- `Saved folders` is an `h3`: the sidebar title (`Folder manager`) is the
  manager's one `h2`.
- The saved list fills the rail instead of capping at 45%: with the add group
  above it and nothing below, the list is the manager's whole body. Fifty
  folders scroll; the add group stays pinned above the scroll container.
- The bottom hairline under `.saved` is removed — there is no section below it.
- The heading reads `Saved folders`, not `Folders`: the file rail's heading is
  `Files`, and the two headings must not read as the same thing. It is an `h3`
  under the sidebar's `h2` title (`Folder manager`).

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
  also **switches the page to the file rail** and focuses the new folder's edge
  tile (the active tile is the one persistent statement of which folder is open):

```text
add succeeded : rails.open("files")
                focusVisible([
                  el("edge-tabs").querySelector(`.edge-tab[data-path="${cssEscape(root)}"]`),
                  el("filter-input"),
                ])
```

- The switch is the point of the form: a folder is added in order to browse it,
  and leaving the manager open would hide the result of the action behind a
  second press. Focus has to move because `Add` is `display: none` in the same
  step, and the active tile is the control that states which folder is open and
  is visible in every rail state, so a screen reader announces the folder on
  arrival (`Show {name}`, current). The filter input is the fallback when the
  tile cannot be focused. Adding a second folder is two presses away: the
  manager toggle (or a row click on the existing folder), then Add.
- A failed add does **not** switch: the manager stays open, the message is on the
  inline error line, and focus goes to the offending field.
- The `.rail .folder-add` descendant selector is replaced by
  `.folder-manager .folder-add`; the old selector must not be left behind, or
  the manager's form inherits two competing rule sets.
- An open row edit is **not** cancelled by a switch away: `rails.open` touches
  neither `state.editing` nor the draft. The form is still rendered when the
  manager comes back, with the typed text intact. Switching back does not focus
  it; the toggle keeps focus and `Tab` reaches the form.

### Saved folder row

```html
<li class="folder-item is-current" data-path="/mnt/projects/webapp/docs/design">
  <button type="button" class="folder-info folder-open"
          data-path="/mnt/projects/webapp/docs/design"
          aria-label="Open Design tools"
          title="/mnt/projects/webapp/docs/design">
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
.folder-list { display: flex; flex-direction: column; gap: var(--space-1); }

/* the row's main area is a button: reset the base button box */
.folder-info { display: flex; flex-direction: column; min-width: 0;
  width: 100%; padding: var(--space-1) var(--space-2);
  border: 0; border-radius: var(--radius-sm); background: transparent;
  color: var(--text); font: inherit; text-align: left; cursor: pointer; }
.folder-open:hover { background: var(--row-hover); }
.folder-open:focus-visible { outline: 2px solid var(--focus-ring);
  outline-offset: 2px; }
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

- The row's main area is `<button type="button" class="folder-info folder-open">`
  in the `minmax(0, 1fr)` column; the pencil and trash are sibling buttons in
  `.folder-actions` in the `auto` column. No button is nested in another. The
  button's box is the full first column, so a click on its text or its own
  padding opens the folder; the 4px grid gap and the actions are outside the
  button and do not open it.
- The button carries `data-path`; its accessible name is `aria-label="Open
  {name}"` (the folder name is in the name, matching `Edit {name}` and `Remove
  {name}`), and its `title` is the full path, as the old row `div`'s title was.
  The visible name and path spans are inside it and are its fallback content.
- `Enter` and `Space` activate a native button, so the row has the standard
  button keys — no key handler and no `role` are added. The row is one tab stop
  before its two actions: `Tab` walks open → pencil → trash for each row.
- Clicking the open button opens that folder as a workspace: the delegated click
  handler on `#folder-list` checks `.folder-edit`, `.folder-remove`,
  `.folder-edit-cancel` first, then `.folder-open` and calls
  `openFromRow(path)` — `openTab(path)`, and on success `rails.open("files")`
  and focus that folder's edge tile (decision 22; code in Open-folder tabs).
  The pencil and trash do not open the folder; their behaviour is unchanged.
- The accent bar and the tint both sit on `.folder-info`, not on the `li`: an
  inset shadow on the `li` paints under the child's background and disappears.
  The editing row has no `.folder-info` (its child is the transparent form), so
  `.folder-item.is-editing.is-current` keeps the shadow on the `li`. Do not
  reintroduce the `li`-level rule for static rows. The current-row rule is
  declared after `.folder-open:hover` and has higher specificity, so the open
  folder keeps its quiet `--row-selected` tint and 2px bar under the pointer.
- Hover on the open button is a neutral `--row-hover` step on a non-current row
  only — never the edge tile's solid `--accent` fill. The current row stays
  `--row-selected` while hovered, so the open folder's quiet marker never turns
  into the workspace fill.
- Focus on the open button is the shared 2px `--focus-ring` outline with 2px
  offset, drawn outside the button on `--surface`; the 4px grid gap keeps the
  right edge clear of the pencil, and the ring must not be clipped by `.saved`
  (`overflow-y: auto` clips horizontally too, so keep the `.folder-list` flush
  with the saved padding and add 2px of horizontal room if the ring touches the
  scrollport edge).
- `is-current` is not the only statement of the open folder: the active edge
  tile carries `aria-current="true"`, and the row button's name is `Open {name}`.
  Both the row's bar and tint and the tile's fill come from the same
  `root === path` test.
- The pencil is a 24×24 borderless icon button, the same geometry the remove
  control already uses. Remove's glyph is a 14px trash icon; both keep their
  `aria-label` (`Edit {name}`, `Remove {name}`).
- One rule styles all three icon actions — pencil, trash, reload — so their box,
  hover, and 14px stroke glyph cannot drift apart. `.folder-reload` adds only the
  dim state in File rail head.
- Delete is immediate, as today, with no confirmation. It is hidden while the
  row is being edited so Save and a destructive action never sit side by side;
  Cancel brings it back.
- Hover on either action changes the icon to `--text`; remove changes it to
  `--danger`. Both keep the shared focus ring.

### Edit form

Carried over from the previous design; the Icon field is now the radio-tile
picker (decision 21).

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
    <div class="folder-icon-head">
      <span class="folder-icon-preview" aria-hidden="true">D</span>
      <span class="field-label" id="folder-edit-icon-label">Icon</span>
    </div>
    <div class="folder-icon-picker" role="radiogroup"
         aria-labelledby="folder-edit-icon-label">
      <label class="icon-option" title="Letter (D)">
        <input class="icon-option-input" type="radio" name="icon" value="" checked>
        <span class="icon-option-glyph" aria-hidden="true">D</span>
        <span class="sr-only">Letter (D)</span>
      </label>
      <label class="icon-option" title="Code">
        <input class="icon-option-input" type="radio" name="icon" value="code">
        <span class="icon-option-glyph" aria-hidden="true">
          <svg class="edge-icon" viewBox="0 0 16 16" width="16" height="16"
               aria-hidden="true" focusable="false">
            <path d="M5.5 4 2 8l3.5 4"/><path d="M10.5 4 14 8l-3.5 4"/>
          </svg>
        </span>
        <span class="sr-only">Code</span>
      </label>
      <!-- 31 more label.icon-option: one per allowlist id in Folder icon table order -->
    </div>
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

.folder-icon-head { display: flex; align-items: center; gap: var(--space-2);
  margin-top: var(--space-1); }
.folder-icon-head .field-label { margin-top: 0; }
.folder-icon-preview { background: var(--surface-2); color: var(--text-muted);
  border: 1px solid var(--border); }
.folder-icon-picker { display: grid;
  grid-template-columns: repeat(auto-fill, minmax(24px, 1fr));
  grid-auto-rows: 24px; gap: var(--space-1); padding: var(--space-1);
  max-height: 90px; overflow-y: auto; overflow-x: hidden;
  scrollbar-width: thin; scroll-padding: var(--space-1);
  background: var(--bg); border: 1px solid var(--border);
  border-radius: var(--radius-sm); }
.icon-option { position: relative; display: block; min-width: 0;
  height: 24px; cursor: pointer; }
.icon-option-input { position: absolute; inset: 0; width: 100%; height: 100%;
  margin: 0; padding: 0; border: 0; appearance: none; background: transparent;
  opacity: 0; cursor: pointer; }
.icon-option-glyph { width: 100%; color: var(--text-muted); }
.icon-option:hover .icon-option-glyph { background: var(--row-hover);
  color: var(--text); }
.icon-option-input:checked + .icon-option-glyph { background: var(--accent);
  color: var(--accent-fg); }
.icon-option-input:focus-visible + .icon-option-glyph {
  outline: 2px solid var(--focus-ring); outline-offset: 2px; }
```

- Only one row edits at a time (`state.editing` holds its path). The edit form
  is the only child of the `li`; the text and actions are removed while it is
  open, so there are no nested buttons and no hidden delete target.
- `Save` is the manager's single `.primary`; `Cancel` is neutral.
- Enter in either text input submits natively; the submit handler validates and
  commits. Escape cancels. Enter in the picker never submits the form: a radio
  takes `Space` to check it, and `←`/`→`/`↑`/`↓` move focus and check together
  (native radio group). Clicking a tile checks it.
- `aria-invalid="true"` and `aria-describedby="folder-edit-error"` are set on
  the offending input when the message appears, and removed when it clears. The
  icon picker has no error state: its value is always one of the thirty-two
  allowlisted ids or the empty letter value.
- The nickname may be left empty; the saved name becomes the folder's base name
  (`folderName(path)`), the same rule the backend applies. The input's
  placeholder is that base name, so the result is visible before saving.
- The form is 156px wide at the 180px minimum, 256 at 280, 496 at 520; its
  content box is 140px at 180px.
- The Icon field is two stacked parts. The head row holds the 24×24 preview
  tile — the shared 24px tile rule plus a `--surface-2` fill and a 1px
  `--border`, so it reads as a sample rather than a button — and the `Icon`
  label (`span.field-label`, no `for`; it carries
  `id="folder-edit-icon-label"` and names the group through
  `aria-labelledby`). Under it sits `div.folder-icon-picker`, a bordered field
  box (`--bg`, 1px `--border`, `--radius-sm`) that fills the form width.
- The picker holds one `label.icon-option` per choice: the letter option first
  (`value=""`), then the thirty-two ids in the allowlist order of the Folder
  icon table. Each label wraps a native `<input class="icon-option-input"
  type="radio" name="icon">`, the visible tile `<span class="icon-option-glyph">`
  and an `sr-only` span with the option name (`Letter (D)`, `Code`, …,
  `Database`, `Calendar`, …, `Video`); the label's `title` is the same words.
  The input is absolutely
  positioned over the 24px tile with `opacity: 0`, so the label's whole box is
  the hit target and the glyph never intercepts the click. One radio per
  choice, the same `name`, so the group is one tab stop with native arrow
  movement — no roving `tabindex`, no `role="radio"`, no key handler.
- A picker tile uses the shared tile rule (`.edge-tab`,
  `.folder-icon-preview`, `.icon-option-glyph`): the strip tile overrides the
  size and the letter to 28×28 and `--text-base`, the picker tile keeps 24×24
  and `--text-sm`. `--radius-sm`, no border, and a `text-transform: uppercase`
  letter at `--weight-medium`. Its width is `100%` of the grid cell (about
  26–30px), height 24px, so the glyph is centred in a cell that stretches to
  fill the row.
- The picker grid is `repeat(auto-fill, minmax(24px, 1fr))` with
  `grid-auto-rows: 24px`, a 4px gap, and 4px padding: 4 columns at 180px (cell
  ~29.5px), 8 at 280px, 16 at 520px, 9 in the 304px narrow drawer at a 360px
  viewport (7 at 320px). The 4px
  gap and 4px padding hold the focus ring and the `scroll-padding` keeps it
  clear of the scrollport.
- `max-height: 90px` is three rows of tiles plus their gaps, padding, and
  border (`3×24 + 2×4 + 2×4 + 2×1`). Overflow is `overflow-y: auto;
  overflow-x: hidden; scrollbar-width: thin`, never horizontal: the grid's
  `minmax(24px, 1fr)` shrinks to fit the widest row inside the box even when a
  thin scrollbar appears. The letter plus the thirty-two icons is 33 tiles: at
  180px they need nine rows and at 280px five, so the picker scrolls and a
  sliver of the fourth row shows under the third; at 520px they fill three
  rows (16, 16, 1), so the 90px box fits them exactly and there is no
  scrollbar; the narrow drawer scrolls at 360px (9 columns, four rows).
- The glyph is the visible content; the option name is the `sr-only` text and
  the `title` tooltip. Visible names under each tile are rejected: at 180px the
  picker's content box is 130px, a ~40px name column leaves three columns, and
  33 options would need eleven rows.
- Checked: solid `--accent` fill with an `--accent-fg` letter or glyph — the
  same fill the chosen folder gets on its edge-strip tile — declared after the
  hover rule so the fill holds under the pointer. Unchecked hover:
  `--row-hover` + `--text`. No border, no ring, and no tint marks the checked
  tile. Contrast: `--accent-fg` on `--accent` is 5.2:1 in the light theme and
  7.5:1 in the dark theme.
- Focus: the shared 2px `--focus-ring` outline with 2px offset on the glyph
  span, through `.icon-option-input:focus-visible + .icon-option-glyph`;
  nothing fills or swaps on focus. Focus and check move together in a native
  radio group, so the ring sits on the checked tile.
- The `{letter}` in the first tile, its `sr-only` name, its `title`, and the
  preview tile follow the form draft live: on `input` in the nickname or path
  field, recompute the letter from the trimmed nickname, or from the base name
  of the path when the nickname is empty, and rewrite the letter tile's glyph,
  the sr-only text and the title (`Letter ({letter})`), and the preview when
  the letter radio is checked. When an icon radio is checked, the preview shows
  that id's 16px `.edge-icon` glyph. A `change` in the picker redraws the
  preview the same way.
- Initial state: the folder's saved `icon` id's radio is checked, or the letter
  radio when `icon` is `null` or absent. The preview shows the same thing the
  edge tile would show.
- Save reads the checked radio's `value`: an allowlisted id, or `null` when the
  letter radio is checked. `Save` with only the icon changed is a `{ folders }`
  write, like a nickname edit; it needs no folder request and no `tabs` write,
  and the edge tile re-renders from the new folder list.

### Folder icon

Per-folder, stored on the saved folder entry, used only by the edge-strip tile,
and chosen with the picker above.

```text
settings : folders: [{ path, name, icon }]   icon: allowlist id | null | absent
allowlist: ["code", "chip", "book", "chart", "doc", "image", "folder", "star",
            "terminal", "gear", "waveform", "bug", "home", "clock", "wrench",
            "database", "calendar", "camera", "cloud", "flask", "globe", "key",
            "layers", "link", "lock", "mail", "music", "puzzle", "rocket",
            "search", "shield", "video"]
default  : letter = Array.from(label)[0].toUpperCase()
label    : folders.find((f) => f.path === tab)?.name ?? baseName(tab)
```

| id | Option text | Glyph paths (viewBox 0 0 16 16) |
| --- | --- | --- |
| `code` | `Code` | `M5.5 4 2 8l3.5 4` · `M10.5 4 14 8l-3.5 4` |
| `chip` | `Chip` | `M5 5h6v6H5z` · `M6.5 5V3M9.5 5V3M6.5 13v-2M9.5 13v-2M5 6.5H3M5 9.5H3M13 6.5h-2M13 9.5h-2` |
| `book` | `Book` | `M2.5 4.5h4.2L8 5.8l1.3-1.3h4.2v7.5H9.3L8 13.3l-1.3-1.3H2.5z` · `M8 5.8v7.5` |
| `chart` | `Chart` | `M3 13h10` · `M5.5 13V8.5` · `M8 13V5.5` · `M10.5 13V10` |
| `doc` | `Doc` | `M4.5 2.5h4.5l3 3v8h-7.5z` · `M9 2.5v3h3` |
| `image` | `Image` | `M2.5 3.5h11v9h-11z` · `M6 6.2a1 1 0 1 1-2 0 1 1 0 0 1 2 0` · `M3.5 11 6.5 8l2.5 2.2 1.8-1.5 2.2 2.3` |
| `folder` | `Folder` | `M2.5 4.5h4l1.5 2h5.5v6h-11z` |
| `star` | `Star` | `M8 2.5l1.7 3.5 3.8.5-2.8 2.7.7 3.8L8 11.2l-3.4 1.8.7-3.8L2.5 6.5l3.8-.5z` |
| `terminal` | `Terminal` | `M3 5l3.2 3L3 11` · `M8.5 11.5h4.5` |
| `gear` | `Gear` | `M8 4.4a3.6 3.6 0 1 1 0 7.2a3.6 3.6 0 1 1 0-7.2` · `M11.6 8h1.6M4.4 8H2.8M8 4.4V2.8M8 11.6v1.6M10.55 5.45 11.68 4.32M5.45 10.55 4.32 11.68M5.45 5.45 4.32 4.32M10.55 10.55 11.68 11.68` |
| `waveform` | `Waveform` | `M1.5 10.5h2V5.5h4v5h4v-5h3` |
| `bug` | `Bug` | `M8 5.5a2.6 2.6 0 0 1 2.6 2.6v1.3a2.6 2.6 0 0 1-5.2 0V8.1A2.6 2.6 0 0 1 8 5.5z` · `M6.6 5.6 5.6 3.6M9.4 5.6l1-2` · `M5.4 8.6H3.4M10.6 8.6h2M5.7 10.6 4 12M10.3 10.6 12 12` |
| `home` | `Home` | `M2.5 7.6 8 3l5.5 4.6` · `M4 7v6h8V7` · `M6.5 13V9.8h3V13` |
| `clock` | `Clock` | `M8 3a5 5 0 1 1 0 10a5 5 0 1 1 0-10` · `M8 5.2V8l2 1.2` |
| `wrench` | `Wrench` | `M13.3 3.9 12.4 4.8 11.2 3.6 12.1 2.7A2.8 2.8 0 1 0 13.3 3.9z` · `M8.8 7.2 3 13` |
| `database` | `Database` | `M3 4.5a5 1.8 0 1 1 10 0a5 1.8 0 1 1-10 0` · `M3 4.5v7c0 1 2.2 1.8 5 1.8s5-.8 5-1.8v-7` · `M3 8c0 1 2.2 1.8 5 1.8s5-.8 5-1.8` |
| `calendar` | `Calendar` | `M3 5h10v8H3z` · `M5.5 3v2M10.5 3v2` · `M3 7.5h10` |
| `camera` | `Camera` | `M2.5 6h11v7h-11z` · `M5.5 6 6.5 4.5h3L10.5 6` · `M10 9.5a2 2 0 1 1-4 0a2 2 0 1 1 4 0` |
| `cloud` | `Cloud` | `M11.4 12.7H6.6a3.9 3.9 0 1 1 3.8-5h1a2.5 2.5 0 1 1 0 5z` |
| `flask` | `Flask` | `M6.5 3h3` · `M7 3v3.2L3.6 12a1.2 1.2 0 0 0 1 1.4h6.8a1.2 1.2 0 0 0 1-1.4L9 6.2V3` · `M4.9 9.8h6.2` |
| `globe` | `Globe` | `M8 2.5a5.5 5.5 0 1 1 0 11a5.5 5.5 0 1 1 0-11` · `M8 2.5c-2.2 2-2.2 9 0 11M8 2.5c2.2 2 2.2 9 0 11` · `M2.5 8h11` |
| `key` | `Key` | `M7.4 8a2.5 2.5 0 1 1-5 0a2.5 2.5 0 1 1 5 0` · `M7.4 8H13.5` · `M10.5 8v2.2M13 8v2.2` |
| `layers` | `Layers` | `M8 2.8 13.2 5.45 8 8.1 2.8 5.45z` · `M2.8 8.1 8 10.75 13.2 8.1` · `M2.8 10.75 8 13.4 13.2 10.75` |
| `link` | `Link` | `M6.2 10.4H5.3a2.9 2.9 0 0 1 0-5.8h0.9` · `M9.6 4.6h1a2.9 2.9 0 1 1 0 5.8H9.6` · `M5.6 7.5h4.7` |
| `lock` | `Lock` | `M3.5 7h9v6h-9z` · `M5.5 7V5.2a2.5 2.5 0 0 1 5 0V7` · `M8 9.6v1.8` |
| `mail` | `Mail` | `M2.5 4.5h11v7.5h-11z` · `M2.5 5 8 8.8 13.5 5` |
| `music` | `Music` | `M7 12V4l6-1.4v8` · `M7 12a1.5 1.5 0 1 1-3 0a1.5 1.5 0 1 1 3 0` · `M13 10.6a1.5 1.5 0 1 1-3 0a1.5 1.5 0 1 1 3 0` |
| `puzzle` | `Puzzle` | `M3.5 6.2h2.6a1.5 1.5 0 0 1 3 0h1.4v1.9a1.5 1.5 0 0 1 0 3v1.4h-7z` |
| `rocket` | `Rocket` | `M8 2.6c1.5 1.5 2.3 3.6 2.3 5.9v2.6H5.7V8.5c0-2.3.8-4.4 2.3-5.9z` · `M9.2 7.2a1.2 1.2 0 1 1-2.4 0a1.2 1.2 0 1 1 2.4 0` · `M5.7 9.3 3.4 12.5h2.3z` · `M10.3 9.3 12.6 12.5h-2.3z` |
| `search` | `Search` | `M9.7 7a2.7 2.7 0 1 1-5.4 0a2.7 2.7 0 1 1 5.4 0` · `M9.1 9.1 13 13` |
| `shield` | `Shield` | `M8 2.7c1.4.9 2.9 1.6 5 1.9v4.2c0 2.4-1.9 3.8-5 4.5-3.1-.7-5-2.1-5-4.5V4.6c2.1-.3 3.6-1 5-1.9z` |
| `video` | `Video` | `M2.5 5.5h7.5v6h-7.5z` · `M10 8.5 13.5 6v5z` |

The table order is the allowlist order: the picker's tile order, the backend's
validation list, and `FOLDER_ICONS` insertion order are the same sequence.

- The thirty-two ids are the backend's validation allowlist as well as the
  frontend's: an unknown id is rejected on write and normalised to `null` (the
  letter default) on read. The backend keeps the id list as one constant in
  `backend/config.py`; the glyph table lives beside the existing `PENCIL_PATHS`
  and `TRASH_PATHS` tables in `ui.js`.
- The set is the original eight in their original order, then the eight that
  followed them, then the sixteen added in decision 26 — each batch appended
  after the previous one (the second eight after `star`, the third sixteen
  after `database`), so no earlier id moved. The second batch
  answers embedded-systems folders the first eight could not label: `terminal`
  for a shell or log, `gear` for build or config, `waveform` for a scope or
  signal capture, `bug` for a defect, `home` for the project root, `clock` for
  timing or schedules, `wrench` for tools and scripts, `database` for a data or
  log store. The third batch covers the general folder types and the
  engineering ones the first sixteen lacked: `calendar` for schedules,
  `camera` for captures and photos, `cloud` for sync or backups, `flask` for
  tests and experiments, `globe` for web or network, `key` for signing keys,
  `layers` for PCB layers and stacks, `link` for references, `lock` for
  secrets, `mail` for mail or drafts, `music` for audio, `puzzle` for plugins
  or modules, `rocket` for releases, `search` for investigation, `shield` for
  safety and security, `video` for demos or recordings.
- Every glyph is drawn as `<path>` elements inside the shared `.edge-icon`
  (`16×16`, `fill: none`, `stroke: currentColor`, `stroke-width: 1.4`, round
  caps and joins) — the same stroke style as the strip's manager toggle, so a
  tile with a `chip` icon and the toggle above it read as one family. The
  second eight stay inside a 2.2px inset of the viewBox, the same optical size
  as the original eight; the sixteen added ids keep the same optical size, with
  a 2–2.5px inset on every side (the cloud's right bump is the closest, 2.1px
  from the edge), and stay legible at 16px and 22px.
- Glyphs live in one JS table (`FOLDER_ICONS`), keyed by id, value an array of
  path `d` strings. `icon(paths)` in `ui.js` already builds exactly this SVG;
  pass it the table entry. No inline SVG in the row, no `innerHTML`.
- The default letter never needs an icon: the tile's text is the letter.
- The add form has no icon field; a new folder is saved `{ path, name }` with no
  `icon` key, which reads as `null` — the letter default (decision 21).
- The manager row does not show the icon: the row has 156px at the minimum
  width and its open button's box holds two text lines already. The edge strip
  is the one place an icon is rendered.
- A tile whose folder is no longer saved has no folder entry, so it has no icon
  and falls back to the base-name letter; the letter and the tooltip come from
  the same `label(path)` lookup.

## Rail

```
aside#tool-rail.sidebar.rail  aria-label="Files"
├─ header.sidebar-header    h2#rail-heading.sidebar-title "{workspace name}" + button.sidebar-close
├─ div.rail-filter-row      input#filter-input.filter + button#reload-files.folder-reload
├─ div.rail-sort-row        label.sr-only + select#sort-select
├─ ul#tool-list.tool-list   role="listbox" aria-labelledby="rail-heading"
├─ p#rail-empty.rail-empty
└─ p#rail-footer.rail-footer
```

```css
/* box geometry comes from .sidebar — only the rail's own children here */
.rail-filter-row { display: flex; align-items: center; gap: var(--space-2); }
.rail-filter-row .filter { flex: 1 1 auto; min-width: 0; width: auto; }
.rail-sort-row { display: flex; justify-content: flex-end; }
.tool-list { flex: 1 1 auto; min-height: 0; overflow-y: auto;
  list-style: none; margin: 0; padding: 0; }
.tool-list:empty { display: none; }
```

- `.rail` alone adds no properties: the shared `.sidebar` class owns the box.
  The header is the shared `.sidebar-header` block (Sidebar header); the rail
  adds no header rule of its own.
- `.tool-list:empty { display: none }` is new: without it the empty list keeps
  its `flex: 1 1 auto` share and `#rail-empty` is pushed to the bottom of the
  rail. With it, the message sits directly under the sort row, where it reads as
  a result, not a footer.
- The sort select sits in `.rail-sort-row` directly under the filter row,
  right-aligned: its right edge lines up with the reload button's, and the
  `.rail-heading-row` (heading + select on one line) is gone because the heading
  moved into the shared sidebar header (decision 28). The select keeps
  `max-width: 50%` and its visually hidden `Sort files` label.
- The rail no longer contains a folder selector, a folder path line, an add
  form, folder rows, or any edit/delete control. If a control here touches
  `folders` or changes `root`, it is in the wrong rail.
- `#rail-footer` (`Showing the first n files.`) stays last, below the list.

## File rail head

There is no folder selector in the file rail (decision 7). The rail opens with
the shared sidebar header — the open workspace's name (or `Files` when none is
open) and its close button — then the filter row (the filter input and the
reload button), then the sort row with the sort select. The folder is chosen
outside the rail: an edge tile, a manager row, or the add form.

```html
<header class="sidebar-header">
  <h2 id="rail-heading" class="sidebar-title">Design tools</h2>
  <button type="button" class="sidebar-close"
          aria-label="Close the file list" title="Close the file list">
    <svg class="folder-icon" viewBox="0 0 16 16" width="14" height="14"
         aria-hidden="true" focusable="false">
      <path d="M4.5 4.5l7 7"></path>
      <path d="M11.5 4.5l-7 7"></path>
    </svg>
  </button>
</header>
<div class="rail-filter-row">
  <input id="filter-input" class="filter" type="search"
         aria-label="Filter files" placeholder="Filter files…" autocomplete="off">
  <button type="button" id="reload-files" class="folder-reload" disabled
          aria-label="Reload the file list" title="Reload the file list">
    <svg class="folder-icon" viewBox="0 0 16 16" width="14" height="14"
         aria-hidden="true" focusable="false">
      <path d="M2.5 8A5.5 5.5 0 0 1 12.3 4.5"/>
      <path d="M9.6 2.4 12.4 4.4 10.4 7.2"/>
    </svg>
  </button>
</div>
<div class="rail-sort-row">
  <label class="sr-only" for="sort-select">Sort files</label>
  <select id="sort-select" class="sort-select">
    <option value="name">Name</option>
    <option value="time">Newest</option>
    <option value="path">Path</option>
  </select>
</div>
```

```css
.rail-filter-row { display: flex; align-items: center; gap: var(--space-2); }
.rail-filter-row .filter { flex: 1 1 auto; min-width: 0; width: auto; }
.rail-sort-row { display: flex; justify-content: flex-end; }
.folder-reload[aria-disabled="true"] { opacity: 0.5; cursor: default; }
.folder-reload:disabled:hover,
.folder-reload[aria-disabled="true"]:hover { background: transparent;
  color: var(--text-muted); }
```

- **No selector, no path line.** `#folder-select`, `#folder-picker-path`, the
  `Folder` label, the placeholder options (`Choose a folder…`, `No saved
  folders`, `Loading folders…`), `.folder-select`, `.folder-picker`,
  `.folder-picker-head`, and `renderFolderSelect` are all removed. The full path
  of the open folder is still visible on its manager row (and in the row's
  `title`); the active tile and its `title` name the open folder in the strip.
- The reload button is 24×24, the same box as the pencil, trash, and strip
  toggle, and sits at the right end of the filter row, 8px from the input. The
  filter keeps ~124px at 180px — its placeholder fits — and the row's height is
  the filter's 36px, so the button adds no row. The title lives in the sidebar
  header; the sort select has its own `.rail-sort-row` below the filter row
  (see Widths for why the button is not there).
- Tab order follows DOM order: `.sidebar-close` → `#filter-input` →
  `#reload-files` → `#sort-select` → `#tool-list`. Visual order and reading
  order agree, and no positive `tabindex` is used.
- The input keeps its `aria-label="Filter files"` (no visible label), its
  `placeholder="Filter files…"`, and its Escape-clears and Enter-opens-first
  behaviour. `/` still opens the file rail (`rails.open("files")`) and focuses
  `#filter-input`.
- `renderBar` sets the reload's availability from `state.root`,
  `state.restoring`, and `state.scanning` on every render, including while the
  rail is hidden, so the button is correct the moment the rail appears.
- States: no folder open (`disabled`, dimmed) — the rail shows the no-open
  empty message; restoring (`disabled`, dimmed); a scan in flight
  (`aria-disabled="true"`, dimmed); folder open and idle (enabled).

### Reload button

The filter row holds the reload control. Its box geometry is the shared
icon-action rule in the Saved folder row; only the dim state is its own.

- The row is a flex row with an 8px gap and centre alignment; the filter input is
  `flex: 1 1 auto; min-width: 0` and the button `flex: 0 0 auto`. The button's
  right edge aligns with the sort select's right edge below it.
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
  user just pressed takes focus off it in some browsers. `aria-disabled="true"`
  announces the busy state, the dim rule matches the disabled look, and the
  handler returns early. The dim value is the 0.5 the base `button:disabled` rule
  already uses.
- Focus stays on the button across a reload. It is not rebuilt by the render
  pass — `renderBar` toggles attributes on the existing node.
- A disabled button still matches `:hover`, so the dim rules also cover `:hover`
  and clear the background: neither unavailable state lights up under the pointer.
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
  line.
- `filter` and `sort` are left alone. The reload refreshes the listing under the
  view the user chose, so the filtered rows and the truncation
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
- `scanSeq` is shared with `scan()`, `openTab()`, and the add form, so a reload
  cannot paint a stale list over a newer scan, or the reverse.
- Rows already on screen stay while the request is in flight; skeleton rows
  appear only when the list is empty (`state.scanning && tools.length === 0`). A
  failed reload keeps the previous rows and reports on the status line, so the
  rail never blanks on an error.
- A reload runs while the rail is closed too, if it was started before the
  switch; the result fills the hidden list and is correct when the rail returns.
  The button itself is `display: none` with its rail, so no keyboard user can
  reach it from another state.

## File sorting

The sort row holds the sort control on the right, directly under the filter row:

```html
<div class="rail-sort-row">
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
- The control has its own row since the sidebar title moved into the shared
  header with the close button: at 180px the header inner width is 156px and the
  workspace name + the 24px close + the select (capped at 50%, 78px) + gaps
  would not fit on one line. The select stays capped at 50% of its row and is
  right-aligned, so it lines up with the reload button above it.
- Changing the sort keeps the filter and the open folder, resets the keyboard
  cursor to the first row, and redraws the list. The selected file stays
  selected.
- The choice is stored in `localStorage` under `webtools:file-sort` and
  reapplied on load. An unknown stored value falls back to `Name`.

## Open-folder tabs

The open folders are listed in one place: the `#edge-tabs` group in the left
edge strip (Edge-strip folder tabs), below the manager toggle and the
separator, in the stored `tabs` order, top to bottom. There is no strip in the
pane. A slot's tile activates its folder; its close badge, or
`Backspace`/`Delete` on the focused tile, closes it; dragging a tile or
`Alt+↑`/`↓` on the focused tile moves it to a new position (Reordering the
tabs). All of these are available whether or not a file is selected and in
every rail state.

### Tab data and writes

```text
settings : { root, folders: [{ path, name, icon? }], tabs: [path, …] }
state    : state.tabs   — stored order, strings, one entry per folder path
active   : the entry whose path is state.root; root null means no active tile
label    : folders.find((f) => f.path === tab)?.name ?? baseName(tab)
iconId   : folders.find((f) => f.path === tab)?.icon ?? null
```

- `tabs` is a plain array of folder paths in the stored order: appended on open,
  reordered only by a drag or `Alt+↑`/`↓` (Reordering the tabs). It lives in the app
  settings beside `root` and `folders`, so export, import, and another browser
  see the same tiles. It is not in `localStorage`. The `#edge-tabs` group draws
  from this one array.
- `state.tabs` starts `[]`. `restore()` sets it from `settings.tabs`. A stored
  `tabs` is normalised to strings, duplicates dropped, order kept; a missing
  value is `[]`. If `settings.root` is set and not in the list, the restore
  appends it and writes `{ tabs }` — that one rule migrates an older settings
  file and repairs a list that somehow lost its active entry.
- One entry per folder path. Duplicate paths are never added: the open paths are
  checked before appending, and the path compared is the resolved
  `listing.root`, not the typed string.
- No per-tile file memory. `last_tool` is one global value and is cleared by a
  tile click.
- Settings writes, per action:

| Action | Settings written |
| --- | --- |
| Add a folder | `{ root, folders, tabs }` — the new path appended if absent |
| Manager row click, folder not open | `{ root, tabs, last_tool: null }` |
| Manager row click, folder already open | `{ root, tabs, last_tool: null }` (same open path) |
| Tile click, folder not active | `{ root, tabs, last_tool: null }` |
| Active tile click, `files` already open | none (no-op) |
| Double-click on the active tile, `files` shown | none; closes the rail (`none`) |
| Double-click on a tile whose first click opened it | none (stays open on `files`) |
| Active tile click, `manager` or `none` open | none (rail switch only) |
| Close an inactive tile | `{ tabs }` |
| Close the active tile, another entry remains | `{ root, tabs, last_tool: null }` |
| Close the last tile | `{ root: null, tabs: [] }` |
| Reorder a tile (drag drop, or `Alt+↑`/`↓` on the focused tile) | `{ root, tabs }`; `folders` and `last_tool` unchanged |
| Drop a tile on itself, or keyboard move at an end | none (no-op) |
| Restore | reads `tabs`; writes `{ tabs }` only when `root` was appended |
| Restore, open folder unavailable | `{ root: null }`; `tabs` unchanged |
| Edit a nickname | `{ folders }`; the tile's letter and title follow, no `tabs` write |
| Edit an icon | `{ folders }`; the tile follows, no `tabs` write |
| Edit a path | `{ folders, tabs }` — the path replaced in place (plus `root` when it was the open folder, as today) |
| Delete a folder | `{ folders, tabs }` — the path dropped from `tabs` (plus `root: null` when it was open, as today) |
| Reload files | none |

### Opening a folder adds its entry

Every path that opens a folder appends its entry if absent, in the same state
update and the same settings write:

- **Add** — after the scan succeeds, `tabs` gets the resolved path at the end;
  the new folder is the active tile. `rails.open("files")` switches the rail
  and the new folder's tile takes focus.
- **Manager row click** — `openFromRow(path)` runs `openTab(path)`: the resolved
  path is appended if absent and becomes the active tile; on success
  `rails.open("files")` switches the rail and that tile takes focus.
- **Restore** — `tabs` comes from settings; the open folder is the active tile.
- **A tile click** — the clicked path is already in `tabs`, so the list does not
  change; the tile becomes active (and the rail switches to `files`).
- **A double-click on the active tile while `files` is shown** closes the file
  rail (`rails.open("none")`); the first click of the gesture must have landed
  on the already-active tile with `files` shown (checked through `event.detail`
  on the click). Any other double-click is a no-op — the first click already
  opened or switched the folder, so it stays open.

### Switching by clicking a tile

A tile click is a fresh open of that folder through the shared open path
(`GET /api/folder`, the shared `scanSeq`, the saved-folder guard), with three
properties that belong to the open-folder list:

1. **Nothing carries over.** The listing is adopted with `selected: null` and
   `toolUrl: null`, and the filter is cleared — on a click that opens a folder.
   No iframe carry-over on an open: a file left open in one folder never
   reappears under a folder switch.
2. **`tabs` is part of the write.** `{ root, tabs }` in one save, not two.
3. **`last_tool` is cleared** in the same write (`last_tool: null`).

The click has three cases (decision 23):

```text
tile click (path !== state.root)
  → openTab(path); if it succeeds, rails.open("files"); focus stays on the tile
tile click (path === state.root) and body.dataset.activeRail === "files"
  → return                                   // no-op: no scan, no clear, no close
tile click (path === state.root) and rail is "manager" or "none"
  → rails.open("files")                      // no scan; listing, filter, selection kept
close badge click
  → closeTab(close.dataset.path)
keydown on tile
  → key === "Backspace" || key === "Delete", no Ctrl/Meta/Alt/Shift, not repeat
    → preventDefault(); closeTab(tile.dataset.path)
  → key === "ArrowUp" || key === "ArrowDown", altKey, no Ctrl/Meta/Shift, not repeat
    → preventDefault(); moveTab(tile.dataset.path, from + (down ? 1 : -1))
      // an end is a no-op; the tile stays focused
drag tile, drop on slot index i
  → to = i > from ? i - 1 : i
  → cleanup(); moveTab(path, to)                     // to === from is a no-op

openTab(path):
  const seq = ++scanSeq
  set({ scanning: true, error: null, notice: null })
  const listing = await client.folder(path)         // the same request scan() makes
  if (seq !== scanSeq) return                       // a newer scan won
  if (!state.folders.some((f) => f.path === listing.root)) {
    set({ scanning: false })                        // the saved-folder guard
    set({ error: "That folder is no longer saved." })
    return { ok: false }
  }
  const tabs = state.tabs.includes(listing.root)
    ? state.tabs : [...state.tabs, listing.root]
  await client.saveSettings({ root: listing.root, tabs, last_tool: null }).catch(() => {})
  // a reorder can land while the write is in flight: adopt the current list, not the stale local
  const adoptedTabs = state.tabs.includes(listing.root)
    ? state.tabs : [...state.tabs, listing.root]
  set({ root: listing.root, token: listing.token, tools: listing.tools,
        truncated: listing.truncated, selected: null, toolUrl: null,
        filter: "", active: 0, scanning: false, tabs: adoptedTabs })
  el("filter-input").value = ""
  return { ok: true }

openFromRow(path):                                  // manager row open button
  const result = await openTab(path)
  if (!result.ok) return                            // manager stays open; status reports
  rails.open("files")
  focusVisible([
    el("edge-tabs").querySelector(`.edge-tab[data-path="${cssEscape(path)}"]`),
    el("filter-input"),
  ])
```

- A tile click that opens a folder leaves focus on the clicked tile:
  `renderTabs` re-focuses the matching control by class and `data-path` after
  the rebuild (Rendering the tabs), so neither `openTab` nor the handler needs a
  focus call. The rail switch does not rebuild the tiles.
- **Clicking the active tile while the file rail is shown does nothing.** No
  rescan, no filter clear, no selection change, no rail change, and focus stays
  on the tile. The old "rescan on every tile click" rule is gone: it silently
  dropped the open file and the filter, and refreshing the open folder is the
  reload button's job.
- **Clicking the active tile while the manager or no rail is shown** switches the
  rail to `files` (`rails.open("files")`) with **no** rescan: the listing, the
  filter, the open file, and the status line are kept, and the tile keeps focus.
- **Clicking a tile for another folder** always runs `openTab(path)` and, on
  success, switches the rail to `files`. A failed scan leaves the active tile
  unchanged (the clicked tile does not become active), leaves the rail where it
  was, keeps the previous listing and selection, and reports on the status line
  through the existing error path. The tile itself stays.
- A manager row click uses the same `openTab(path)`; on success it switches the
  rail to `files` and focuses the active tile because the clicked row button is
  hidden by the switch. On failure the manager stays open and the status line
  reports (decision 22).
- A tile stays clickable while a scan runs. There is no disabled tile state: the
  shared `scanSeq` makes the newest open win.
- Neither opening path touches an open edit row or the add form's inputs.

### Closing a tab

The close badge is the 16×16 `button.edge-tab-close` at the tile slot's
top-right (Edge-strip folder tabs). `aria-label` and `title` are `Close {name}`,
the same word for the screen reader and the tooltip. Two controls call the same
function: the badge's click, and `Backspace` or `Delete` on the focused tile.

```text
close click       : closeTab(close.dataset.path)
tile keydown      : Backspace / Delete on .edge-tab (no modifier, not repeat)
                    → preventDefault(); closeTab(tile.dataset.path)

closeTab(path):
  const index = state.tabs.indexOf(path)
  const tabs = state.tabs.filter((tab) => tab !== path)
  if (path !== state.root) {                       // inactive entry
    set({ tabs }); save { tabs }                   // root unchanged; an in-flight scan of another folder stays valid
    focusTabAt(index)                              // the tile that took its place, else the last
    return
  }
  scanSeq += 1                                     // an in-flight scan must not reopen the closed active folder
  const next = tabs[index] ?? tabs[index - 1] ?? null   // the next tile down, else the one above
  if (next) {
    set({ tabs })                                  // drop the closed entry before the open
    focusTabAt(index)                              // focus is off <body> while the rescan runs
    openTab(next)                                  // activates, rescans, clears filter + selection
    return
  }
  set({ tabs: [], root: null, token: null, tools: [], truncated: false,
        selected: null, toolUrl: null, active: 0, scanning: false,
        error: null, notice: null })
  el("filter-input").value = ""
  focusVisible([el("manager-toggle")])             // the group is hidden; nothing is left in it
  save { root: null, tabs: [] }

focusTabAt(index):
  const tiles = el("edge-tabs").querySelectorAll(".edge-tab")
  const tile = tiles[index] ?? tiles[tiles.length - 1]
  if (tile) tile.focus()
  else focusVisible([el("manager-toggle")])
```

- The badge and the shortcut close the entry only. `folders` is untouched, so
  the folder stays in the manager (and can be reopened from its row), and the
  folder's files are never touched. Closing never changes the rail.
- Closing the **active** entry activates the next entry down the list; if there
  is none, the one above. That is a switch, so it rescans, clears the filter and
  the selection, and writes `{ root, tabs, last_tool: null }`.
- Closing an **inactive** entry changes nothing else: same active tile, same
  listing, same selected file, same filter, same status line.
- Closing the **last** entry leaves no tabs, `root` null, `#edge-tabs` and
  `.edge-sep` hidden, the pane empty (no header, no iframe), and no status
  message. The listing and filter are cleared as the open-folder delete does,
  minus the notice.
- `scanSeq` is bumped so a scan started before the close cannot paint a root
  back onto a closed folder.
- The badge is not disabled while a scan runs, and it never asks for
  confirmation.
- Focus after a close is `focusTabAt(index)`: the tile now at the closed index
  (the next tile down); when the list is shorter than that, the last tile (the
  one above); when nothing remains, `#manager-toggle`. That is the same target
  for an active close (the new active tile) and an inactive close. The rebuild
  re-focuses by class and `data-path`; the closed slot is gone, so focus never
  falls to `<body>`.
- When the last entry closes, focus goes to `#manager-toggle`, which is in the
  edge strip and always in the layout.

### Consistency with the manager

- Editing a folder's **path** moves its entry: the path is replaced at the same
  index in `tabs`, so the tile does not jump to the end. If the folder did not
  have an entry, no tile appears. If it is the open folder, `root` follows the
  new path (existing rule) and the moved tile is still the active one.
- Editing a folder's **nickname** changes the tile's letter (when it is on the
  letter default) and its `title` on the next render. No `tabs` write.
- Editing a folder's **icon** changes the tile's glyph, or returns it to the
  nickname's letter for `Letter (…)`. No `tabs` write.
- A folder entry arriving without an `icon` key (older settings, an add) is
  normalised to `null` on restore; an id outside the allowlist is also
  normalised to `null`, so the tile is a letter rather than a blank icon.
- Deleting a folder drops its tile. Deleting the **open** folder drops its tile
  and keeps the manager's documented result: `root` cleared, the manager stays
  open, the existing notice, and any other tiles stay with none active.
  Deleting a non-open folder that has a tile drops just that tile; the active
  tile and listing are unchanged. See the Manager behaviour rules table.
- A tile whose folder fails to scan stays. There is no per-tile error mark, no
  disabled tile, and no second message: the existing status line reports, once,
  and the tile remains clickable so the user can retry.
- A tile whose folder is no longer saved keeps its place and its base-name
  letter and `title`; a click to open it reports `That folder is no longer
  saved.` on the status line (the saved-folder guard), and the tile stays. A
  click on it while it is the active tile and `files` is shown is still the
  no-op case.

### Rendering the tabs

- `renderTabs(current)` is called from `renderAll`, like the rails, so the tiles
  are always current. It rebuilds the `#edge-tabs` group from one key: `root`,
  `tabs`, and the label and icon id of each tabbed folder.
  `JSON.stringify([current.root, current.tabs, current.tabs.map((tab) => [label(tab), iconId(tab)])])`
  is the key; an unchanged key returns at once, so a filter keystroke or a
  status message never rebuilds the group. The key includes the whole `tabs`
  array, so a reorder (a new array order) is a new key and rebuilds the group;
  no key change is needed for it.
- On rebuild: `group.hidden = sep.hidden = current.tabs.length === 0`; one
  `div.edge-tab-wrap` per path, in order, holding:
  - `button.edge-tab` with `draggable="true"`, `data-path`,
    `aria-label="Show {name}"`, `title = {name}`,
    `aria-keyshortcuts="Alt+ArrowUp Alt+ArrowDown Backspace Delete"`,
    `aria-current="true"` on the active tile only, `.is-active` on it only; its
    content is the icon id's `<svg class="edge-icon">` when `iconId(tab)` is in
    `FOLDER_ICONS`, otherwise the uppercased first character of the label as
    text.
  - `button.edge-tab-close` with `data-path`, `aria-label` and `title`
    `Close {name}`, and the 10px `.folder-icon` cross SVG (`aria-hidden`,
    `focusable="false"`).
- **Focus survives a rebuild.** Capture `document.activeElement` before
  rebuilding; if it was an `.edge-tab` or an `.edge-tab-close` with a
  `data-path`, focus the matching control (same class, same `data-path`) after.
  The same trick `renderFolders` uses, matched on class and `data-path`. A
  focused tile therefore keeps focus across the rebuild, and `closeTab`'s
  `focusTabAt` runs after the rebuild for the tile that took the closed one's
  place.
- **The active tile scrolls into view.** When the active path differs from the
  one painted last, call
  `scrollIntoView({ block: "nearest", inline: "nearest" })` on the active tile
  — instant, no smooth behaviour, so it does not animate and needs no
  reduced-motion rule. Do not call it on every render: it would fight a user who
  scrolled the group by hand.
- All text is `textContent`; the icon path `d` strings come from the constant
  `FOLDER_ICONS` table, never from settings. The nickname and the path are user
  data.
- The group is not rebuilt for a scan that fails, so a failed click leaves the
  old tile state and focus where it was.
- Click and key handling: one delegated `click` handler on `#edge-tabs` that
  returns while a drag is in progress, checks `closest(".edge-tab-close")` first
  (`closeTab(path)`), then `closest(".edge-tab")` and applies the three
  tile-click cases above (`openTab` + `rails.open("files")`, the no-op, or the
  rail-only switch). One delegated `keydown` handler on `#edge-tabs`: when the
  event target is an `.edge-tab`, (a) `Backspace` or `Delete` with no
  `Ctrl`/`Meta`/`Alt`/`Shift` and `event.repeat` false → `preventDefault()` and
  `closeTab(tile.dataset.path)`; (b) `Alt+↑`/`Alt+↓` with no
  `Ctrl`/`Meta`/`Shift` and `event.repeat` false → `preventDefault()`,
  `moveTab(tile.dataset.path, from + (↓ ? 1 : -1))` (Reordering the tabs;
  `moveTab` ignores an out-of-range target, so an end is a no-op). Ignore events
  that hit the group's own gap or padding or the close badge.
- Drag handling: delegated `dragstart`, `dragover`, `drop`, and `dragend` on
  `#edge-tabs` (plus a `window` `dragend` listener for a drag released outside,
  as `home/dnd.js` has), per Reordering the tabs: payload
  `application/x-webtools-tabs`, `dropIndex` from the slot midpoints on the
  group's computed axis, `.drop-before`/`.drop-after` on the target wrap,
  `.drag-source` on the dragged wrap, `body.dragging`, and `moveTab(path, to)` in
  `drop` after `cleanup`. `draggable="true"` comes from `renderTabs`, not from
  the template.

## Manager behaviour rules

| Action | Result |
| --- | --- |
| Click the row's name/path button (including its padding) | Open that folder as a workspace through `openFromRow(path)`: append its tile if absent, make it active, rescan, write `{ root, tabs, last_tool: null }`, clear the filter and selection, switch to the file rail, focus that folder's tile. If the scan fails the manager stays open and the status line reports. Clicking the row of the already-open folder runs the same open: it re-scans, clears the filter and selection, writes the same settings, switches to `files` and focuses the tile. |
| Click the pencil | Open the inline editor for that row. Does not open the folder. |
| Click the trash | Delete that folder immediately. No confirmation. Does not open the folder. |
| Add a folder | Save `{ folders, tabs }`, open `{ root }`, append the new folder's entry and make it active, close any open editor, switch to the file rail, focus the new folder's tile (or `#filter-input` if it cannot be focused). The file list lists it and its tile is the active one. |
| Edit a row's nickname | Write `{ folders }`, close the form, focus that row's pencil. The tile's letter and `title` update because they render from `folders`. |
| Edit a row's icon | Write `{ folders }`, close the form, focus that row's pencil. The tile swaps between letter and glyph; the open folder is untouched. |
| Edit the **open** folder's path | Resolve, adopt the listing as `scan()` does, write `{ folders, tabs }`, close. The manager row's path text and the folder's tile (moved in place, still active) follow the new path. |
| Edit a **non-open** folder's path | Resolve, write `{ folders, tabs }`, close. The selection and file list are untouched; the folder's tile, if it has one, moves to the new path at the same index. |
| Delete the **open** folder | Remove it, drop its tile, then clear `root`, `token`, `tools`, `selected`, `toolUrl`, `filter`, `truncated`; write `{ root: null, folders, tabs }`; set `notice: "Folder removed. Choose another folder to list its files."` The page **stays in the manager**: the file rail has nothing to show, so switching to it would trade a useful list for an empty one. Any other tiles stay with none active. |
| Delete a non-open folder | Remove it, drop its tile, write `{ folders, tabs }`. Selection, file list, pane, active tile, and the other tiles are untouched. |
| Delete while its row is editing | Not possible — the trash is absent while the form is open. |
| Switch to the file rail | `data-active-rail="files"`. The manager, its controls, and an open edit draft all leave the screen but not the state. The single resizer stays and now drives the file rail. The edge tiles are in the strip and are untouched. |
| Switch to the manager | `data-active-rail="manager"`. The file rail and its controls leave the screen; a scan already in flight still finishes and fills the hidden list. The resizer now drives the manager. The edge tiles are in the strip and are untouched. |
| Click the manager's header close button (`Close the folder manager`) | `data-active-rail="none"` (persisted on desktop, never written on narrow); focus moves to `#manager-toggle`; `state.editing` and the draft are kept for the return. |

- Deleting the open folder must clear the pane too: `renderPane` already hides
  the header and iframe when `selected` or `toolUrl` is null, so clearing
  `selected` and `toolUrl` is enough. Do not leave `root` pointing at a folder
  that is no longer saved.
- The manager never writes `root` except through a row open (`openFromRow`).
  Only `Add`, a manager row open, a tile click, the restore path, and an edit of
  the open folder do.
- Deleting a folder never deletes files: the manager only edits the settings
  list.

## Focus and keyboard

DOM order, which is also the tab order. Only the open sidebar's controls are in it:

```text
#manager-toggle → #edge-tabs (tile 1 → close 1 → tile 2 → close 2 → …;
                              no stops when the group is hidden)
  state `manager` → .sidebar-close (Close the folder manager)
                    → #folder-input → #folder-name-input → #scan-button
                    → row 1 open → row 1 pencil → row 1 trash → row 2 open → … → #rail-resizer
                    (an open edit row: path → nickname → icon picker (one stop: the
                     checked radio) → Save → Cancel)
  state `files`   → .sidebar-close (Close the file list)
                    → #filter-input → #reload-files → #sort-select
                    → #tool-list (roving) → #rail-resizer
  state `none`    → (nothing between the edge tiles and the pane)
→ pane header buttons
```

The edge group precedes the open sidebar in DOM order, so its tiles are the
first stops after the one toggle in every rail state; `Shift+Tab` from the first
tile reaches `#manager-toggle` in one step.

- A closed sidebar, and the hidden resizer in `none`, are `display: none`: they
  are outside the tab order and outside the accessibility tree. `Tab` never
  enters a sidebar the user cannot see.
- The edge strip is the first focusable group inside `main`: the manager toggle,
  then the edge tiles, then the open sidebar, whose first stop is its header
  close button. A keyboard user opens the manager
  from any state with `Shift+Tab` to `#manager-toggle` and a press (it opens from
  `files` and `none`, and closes from `manager`). The file rail is reached from a
  tile, from a manager row, from Add, or with `/`. No shortcut key is added for
  the manager; the strip is one stop away from either rail's first control. The
  header close button closes the open rail; it never reopens it — the strip does
  that.
- `#rail-resizer` is the last stop in either sidebar, in both states, because it
  follows both asides in the DOM. `Tab` reaches it right after the manager's list
  and right after the file rail's footer.

| Event | Focus |
| --- | --- |
| Open edit (pencil, click or keyboard) | `#folder-edit-path`, all text selected |
| Save succeeds | that folder's `.folder-edit` button |
| Save fails | the offending input |
| Cancel (button or Escape) | that folder's `.folder-edit` button |
| Add succeeds | the new folder's `.edge-tab[data-path]` (the rail switched in the same step); `#filter-input` if it cannot be focused |
| Add fails on a field | that field |
| Click a row's open button (click, `Enter`, or `Space`) | that folder's `.edge-tab[data-path]` after the switch to `files`; `#filter-input` if it cannot be focused |
| Row open fails to scan | the clicked row button keeps focus (the manager stays open); the status line reports; the active tile is unchanged |
| Delete a row | next row's `.folder-edit`; else previous row's `.folder-edit`; else `#folder-input`; else `#manager-toggle` |
| Delete the open folder | same as above; the manager stays open, no other control is focused, the status line announces |
| Edit row removed by Delete | no focus call |
| Press reload | the button keeps focus (it is `aria-disabled`, not disabled while scanning) and the list refreshes under it |
| Reload fails | the button keeps focus; the status line reports and the old rows stay |
| Press the manager toggle, either direction | the toggle keeps focus, including when the press closes the manager (`none`) or swaps `files` → `manager` |
| Press either sidebar's close button (`Close the folder manager` / `Close the file list`) | the rail closes to `none` (persisted on desktop, not on narrow); the button is hidden with the aside, so focus moves to `#manager-toggle` |
| Switch to the file rail some other way (add, row open) | the target rail's active tile, named above |
| Activate an inactive tile (click, `Enter`, or `Space`) | that tile keeps focus; the rebuild re-focuses the matching `.edge-tab[data-path]`; the rail switches to `files` |
| Click the active tile while `files` is shown | no change; the tile keeps focus |
| Click the active tile while `manager` or `none` is shown | the tile keeps focus; the rail switches to `files`; no rescan |
| Tile click on another folder fails to scan | the clicked tile keeps focus; the status line reports; the active tile and rail are unchanged |
| Open edit, then change the icon and Save | that folder's `.folder-edit` button (same as a nickname edit; the picker is not focused afterwards) |
| `→`/`←`/`↓`/`↑` on a focused icon tile | focus and the check move to the adjacent radio (native radio group, wrapping at the ends); the preview tile follows the newly checked option |
| `Space` on a focused icon tile | checks that radio and redraws the preview from it; the form is not submitted |
| Click an icon tile | checks that radio (the label's box is the hit target) and redraws the preview; focus stays where the click left it |
| Close a tile (badge click, or `Backspace`/`Delete` on the focused tile) | the tile now at the closed index (the next tile down); else the tile above; else `#manager-toggle` |
| Close the active tile, another becomes active | the new active tile — the tile now at the closed index, else the tile above (the previous entry that became active) |
| Close the last tile | `#manager-toggle` (the group is hidden; nothing is left inside it) |
| Close a tile while a scan runs | the same rule; `scanSeq` is bumped, and the open of the next active entry wins |
| Move a tile one slot (`Alt+↑`/`↓` on the focused tile) | that tile at its new position: the rebuild re-focuses the matching `.edge-tab[data-path]`, and the tile scrolls into view if it left the scrollport |
| `Alt+↑` on the first tile, or `Alt+↓` on the last tile | no change; the tile keeps focus; no write; no message |
| Drop a dragged tile at a new position | nothing focused by the drop; the tiles repaint in the new order; the status line shows the move receipt |
| Drop on the dragged tile itself (or its adjacent gap) | no change; no write; the drag state is cleaned up |
| Cancel a drag (`Esc` or drop outside) | no change; no write; focus is where the drag started |
| Reorder write fails (keyboard move) | the previous order returns and the tile is re-focused at its old position; the status line reports in `--danger` |
| Reorder write fails (drag drop) | the previous order returns; no focus move; the status line reports in `--danger` |

```text
Open edit      : set({ editing: path }); render; pathInput.focus(); pathInput.select()
Save / Cancel  : set({ editing: null }); render;
                 querySelector(`.folder-edit[data-path="${cssEscape(path)}"]`).focus()
Enter          : form submit (native in a text input) — validate, then commit
Escape         : keydown on the form — cancel, no request
Open row       : click on .folder-open — openFromRow(path); on success rails.open("files"),
                 then focus that folder's .edge-tab[data-path], else #filter-input
Toggle         : rails.js manager click — apply(active() === "manager" ? "none" : "manager");
                 no focus call, the button already has it
Activate tile  : click — inactive: openTab(path) then rails.open("files");
                 active + files: return; active + manager/none: rails.open("files");
                 focus stays on the tile in every case
Close tile     : badge click, or Backspace/Delete on the tile — closeTab(path);
                 focusTabAt(index), else #manager-toggle
Move tile      : Alt+↑/↓ on the tile, or a drag drop — moveTab(path, to);
                 renderTabs re-focuses the tile by data-path (keyboard) and
                 the moved tile scrolls into view; the active tile keeps aria-current
```

- Closing the open manager cannot lose focus: the toggle that closes it is
  outside both rails and keeps focus on itself.
- Opening a rail does not move focus into it. That would break the
  toggle-then-`Tab` model and would need an exception for the `none` state,
  where there is nowhere to go. The manager toggle therefore never moves focus.
- The add path and the manager row open are the two cases where focus must
  move, because the control that had focus is hidden in the same step; both
  land on the active tile in the strip. They and the `/` shortcut are the only
  paths that move focus into a rail or the strip, and all three do it because
  the action itself switched the rail.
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
- The icon picker is one tab stop, not seventeen: the checked radio is the
  group's stop, so `Tab` walks path → nickname → the checked icon tile → Save
  → Cancel and `Shift+Tab` retraces. `←`/`→`/`↑`/`↓` move the focus and the
  check inside the group; `Space` checks the focused tile. No arrow key is
  bound by the form, so the browser's radio behaviour is the one the user
  gets, and the picker adds no `Enter` handler.
- No `Escape` handler on either rail on desktop: Escape belongs to the open
  form only. On narrow, the drawer-level `Escape` is the exception (decision
  27): it closes the drawer only when the press was not consumed by the edit
  form (which cancels), the non-empty filter (which clears), an open tile drag,
  the command palette's `<dialog open>`, or the shell account menu.
- `/` still focuses `#filter-input` from anywhere outside a text field. With
  the file rail closed (`manager` or `none`), `/` opens it first
  (`rails.open("files")`) and then focuses the filter; without that the
  keystroke would be a silent no-op on a `display: none` element.
- Arrow keys inside the file list are unchanged: `↑`/`↓`, `Home`/`End` move,
  `Enter`/`Space` open, each row carries `role="option"` with a roving
  `tabindex`.
- `#reload-files` is skipped by `Tab` while it is `disabled` — no folder open, or
  restoring — because a disabled button is not focusable. While it is only
  `aria-disabled` (a scan in flight) it stays focusable, so pressing it never
  moves focus off it.
- The tile group is ordinary tab order: no roving `tabindex`, no unmodified
  arrow-key movement, no `Escape` handler (`Esc` belongs to an open drag and is
  the browser's, not the group's). `Tab` walks, per open folder, its tile and
  then its close badge, so two stops per entry. The badge is in the tab order
  even while it is not shown — it is `opacity: 0`, not `display: none` or
  `visibility: hidden` — and appears on `:focus-within` as it takes focus. That
  is the cost of a native, separately labelled close button; do not collapse
  the pair into one custom widget with a nested popover.
- `Enter` or `Space` on a tile activates it; `Enter` or `Space` on the badge
  closes it. On the focused tile, `Backspace` or `Delete` (no `Ctrl`/`Meta`/`Alt`,
  `event.repeat` ignored) closes it too — both keys, because Mac keyboards label
  only Backspace — with `preventDefault()` so Backspace never navigates. No
  `Ctrl+Tab` / `Ctrl+W` binding: those belong to the browser. The keydown
  handler is delegated on `#edge-tabs` and only acts when the event target is an
  `.edge-tab`, so a text field elsewhere is untouched. The same handler owns
  `Alt+↑`/`Alt+↓`: with a tile focused the pair moves it one slot (Reordering
  the tabs), calls `preventDefault()` at the ends too, ignores key repeat, and
  keeps focus on the moved tile; `Alt+←`/`→` are not bound.
- A focused tile that is scrolled out of the group is brought back by the
  browser's native focus scroll; the tile that becomes active when the active
  path changes is scrolled with `scrollIntoView` (Rendering the tabs).
- The group sits between `#manager-toggle` and the open sidebar in tab order at
  every width, because `#edge-tabs` is the second child of `.edge-strip`; it is
  hidden with `hidden` (so `display: none`) when there are no tabs, and then
  takes no stops. Opening a folder from a tile, or restoring one, renders the
  tile without moving focus: the control that was used keeps it. The add form
  and a manager row move focus to the new active tile because their own control
  is hidden by the switch. Closing the last tile moves focus, to
  `#manager-toggle`.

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
- A folder open that fails is not a field error: there is no form to attach it
  to, so it goes to the status line (`data-tone="error"`), the active tile and
  the rail are unchanged, and a manager row open leaves the manager open.

## Save behaviour

- **Path unchanged:** update the row's name and icon, write `{ folders }`, close
  the form. No folder request. An icon-only edit takes this same path.
- **Path changed:** `GET /api/folder?path=…` first. On success, replace the row
  with the resolved root and the entered name, write `{ folders, tabs }`, close.
  If the edited row was the open folder, adopt the listing (`root`, `token`,
  `tools`, `truncated`), reset `filter`/`active`/`selected` exactly as `scan()`
  does, so the file list and the moved tile follow the new path.
  On failure the form stays open with the message and nothing is written.
- **Add:** `GET /api/folder` → prepend `{ path: root, name }` to `folders` →
  append `root` to `tabs` if absent → write `{ root, folders, tabs }` → the new
  folder is open and its tile is active. This is the existing `scan()` behaviour,
  kept, plus the entry.
- **Open a folder (tile click on another folder, or manager row click):** adopt
  the listing with nothing selected and the filter cleared → write
  `{ root, tabs, last_tool: null }`, appending the resolved path to `tabs` if
  absent. `folders`, the add form's two inputs, and an open edit row are all
  left alone: the add form keeps whatever draft it holds, so opening a folder
  never destroys a draft in the manager. Then `rails.open("files")`; a row click
  also focuses the active tile. See Open-folder tabs. On narrow this opens the
  file drawer over the pane and leaves it open; the user picks a file there and
  the drawer then closes as above. Opening a folder from the add form or a tile
  behaves the same.
- **Active tile click, `files` shown:** nothing is written. **Active tile click,
  `manager`/`none` shown:** `rails.open("files")` only; nothing is written. On
  narrow, tapping the active tile while the file drawer is open closes the
  drawer (`rails.open("none")`, no storage write because narrow never writes
  the key) on the first tap (`event.detail <= 1`, keyboard activation included); later taps and the
  double-click handler do nothing (decision 27).
- **Choosing a file on narrow:** the drawer closes with `rails.open("none")`
  (no storage write on narrow) when the probe succeeds, then focus moves to
  `#tool-frame`; it also applies when the file was already selected (close and
  focus at once, no probe). If the probe fails the drawer stays open, the row
  keeps focus, and the status line shows the error; a stale probe (token or
  selection changed) leaves the drawer and focus alone. The `restore()` call
  (`selectTool(last, { persist: false })`) never closes the drawer or moves
  focus.
- **Tile click on a folder no longer saved:** nothing is written; the status line
  reports `That folder is no longer saved.`
- **Close a tile:** write `{ tabs }`, or `{ root, tabs, last_tool: null }` when
  another entry became active, or `{ root: null, tabs: [] }` when the last entry
  closed.
- **Reorder a tile (drag drop, or `Alt+↑`/`↓` on the focused tile):** write
  `{ root, tabs }` with the new order, optimistically: the tiles repaint in the
  new order and the write follows. `folders` keeps its own order and is not
  sent; `last_tool` is not sent and not changed; `root` is unchanged. A failed
  write restores the previous order and reports `Could not save the tab order.
  Try again.` on the status line (`--danger`), the same failure path as the
  other tab writes. A drop on the dragged tile itself, a keyboard move at an
  end, a cancelled drag, and a drop outside the group write nothing and change
  nothing.
- **Delete:** write `{ folders, tabs }`, or `{ root: null, folders, tabs }` when
  the open folder was removed. The deleted path is dropped from `tabs` in both
  cases.

## States

Manager:

| State | What renders |
| --- | --- |
| First visit (default) | `body[data-active-rail="manager"]` with no stored choice: the manager is open, `#manager-toggle` is `aria-expanded="true"` and titled `Hide the folder manager`, the file rail is `display: none`. The manager header reads `Folder manager` with its close button at the right. |
| No saved folders | `p.rail-empty` under the `Saved folders` heading: `No saved folders yet. Add one above.` The add group is unchanged and focused normally. |
| Restoring settings | Add inputs and button `disabled`; the list is empty until settings arrive. |
| Row hover | A non-current `.folder-open` button takes `--row-hover`; the current row keeps its `--row-selected` tint and 2px bar; neither uses the accent fill; the pencil and trash keep their own hover. |
| Row focus | The `.folder-open` button shows the shared 2px `--focus-ring` outline with 2px offset; the ring sits outside the button, clear of the pencil and the list edge. |
| Row click | Clicking the row button (or `Enter`/`Space` on it) opens the folder: active tile, rescan, save, switch to `files`, focus on the tile. Clicking the pencil or trash does not open the folder. |
| Folder being edited | One `li.is-editing`; every other row unchanged; list scroll position kept. |
| Open folder being edited | `li.is-editing.is-current`: `--row-selected` background plus the 2px accent bar. |
| At the 50-folder limit | Add `disabled`; the error line reads `You can save up to 50 folders.` |
| Many folders | `.saved` fills the sidebar and scrolls; the add group stays pinned above it. |
| 180px sidebar | Add group 138px inner; nickname ~81px; name and path each one ellipsised line; edit form 156px with Save and Cancel on one row. |
| Manager closed (`files` or `none`) | `display: none`: gone from the layout, the tab order, and the accessibility tree. The strip toggle dims. The width and an open edit draft are kept for the return. |

Rail:

| State | What renders |
| --- | --- |
| No selector | The rail head is the shared sidebar header (workspace name or `Files` + close button), then the filter row (filter + reload), then the sort row with the sort select; there is no `#folder-select`, no path line, no `Folder` label. |
| Workspace open | Header title is the open folder's name — its nickname, or `baseName(path)` when it has none (the tile's label) — and follows a folder switch, a rename, or a path edit. |
| No saved folders | Title `Files`; `p.rail-empty`: `No folders saved yet. Add one in the folder manager.` Reload `disabled`. |
| Restoring settings | Skeleton rows while the saved folder is re-scanned; reload `disabled`. The title shows the restored workspace's name as soon as `root` is set. |
| Folders exist, none open | Title `Files`; empty: `Open a folder from the folder manager or the open-folder tiles.` Reload `disabled`. |
| Scanning | Skeleton rows (`current.scanning && current.tools.length === 0`); a scan finishes normally while the rail is closed and fills it for the next visit. |
| Reloading the list | Reload is `aria-disabled` and dimmed; rows already on screen stay. The filtered rows, the truncation state, the footer, and the cursor update when the response lands; the filter, the sort, and the title are unchanged. |
| No folder open, or restoring | Reload `disabled` and dimmed: there is nothing to re-scan. |
| No HTML files | `No .html files in this folder.` |
| No match | `No files match "scope".` |
| Truncated | Footer `Showing the first n files.`; the header title is unchanged (the workspace name, no count). |
| 180px sidebar | Header row 156px: the workspace name up to 124px, ellipsised, with the 24px close button at the right; filter row 156px: filter ~124px, 24px reload button at the right; sort row 156px with the select capped at 50% at the right. |
| Rail closed (`manager` or `none`) | `display: none`: gone from the layout, the tab order, and the accessibility tree. The manager toggle is expanded in `manager` and dimmed in `none`. |
| Header close pressed | `data-active-rail="none"`; focus moves to `#manager-toggle`; the rail, its header, and its contents leave the screen. |

Edge strip (tiles and close badge):

| State | What renders |
| --- | --- |
| Restoring settings / no tabs | `#edge-tabs` and `.edge-sep` both `hidden`: the strip is the manager toggle and nothing else. The pane starts at `#pane-header` (with a file open) or is empty; no reserved row. |
| One tab | One 36×28 slot (28px tile + 8px badge overhang) under the separator; active if its path is `root`. No scrollbar. Closing it is the last-tab case. |
| Many tabs | The group scrolls vertically inside the strip; the manager toggle stays at the top; the active tile scrolls into view when it becomes active. A thin scrollbar (≤11px) may appear in the 56px track; the slot then fills the 36px content width exactly, ring flush left and badge halo flush right. |
| Active tile | `.edge-tab.is-active`: solid `--accent` fill, `--accent-fg` letter or glyph, `--radius-sm` corners, no bar and no shadow; `aria-current="true"`. |
| Inactive tile | Transparent background, `--text-muted` letter or glyph; hover `--row-hover` + `--text` (neutral, never the accent fill); no `aria-current`. |
| Hover | The tile takes `--row-hover` + `--text`; the slot shows its close badge as an opaque `--surface` disc with a 1px `--border` and a `--text-muted` ×, the same disc on an active and an inactive tile; the badge takes `--row-hover` + `--text` under the pointer. No transition. |
| Close badge at rest | `opacity: 0; pointer-events: none`. Still in the tab order and the accessibility tree. Never visible in the resting strip on any frame. |
| Close badge with keyboard focus | Shown by `:focus-within`; the shared 2px `--focus-ring` outline with 2px offset on a 4px `--surface` halo, so the ring sits on `--surface` even over the active fill; total extent 4px, never clipped. |
| Tile with focus | Shared 2px ring with 2px offset drawn outside the tile on `--surface`, unchanged on the active fill; inside the slot's 4px left margin, the group's 4px padding, `scroll-padding: var(--space-1)`, and the strip's 4px side padding; not clipped. |
| Letter tile | The uppercased first character of the label, 14px at weight 550. No icon id. |
| Icon tile | The 22px `.edge-icon` glyph for the folder's allowlisted `icon` id, `aria-hidden`; same tile geometry, `currentColor` so it turns `--accent-fg` on the active fill. |
| `Backspace`/`Delete` on the focused tile | Closes that entry exactly as its badge does; focus moves down (next tile), else up, else `#manager-toggle`. |
| Close badge / shortcut moved focus | After a close the tile now at the closed index (the next tile down) is focused and its badge is shown by `:focus-within`; when the list got shorter, the tile above; when none remains, `#manager-toggle` and the group is hidden. |
| Tabs exist, no active tab | `root` is null with `tabs` non-empty (the open folder was deleted in the manager, or failed to restore): every tile is inactive, none carries `aria-current`, the group is still shown, and the pane header and iframe are hidden. |
| Folder fails to scan | Tile keeps its position and active state; the status line reports once; no error mark, no disabled state. |
| Saved folder removed elsewhere | The tile is gone on the next settings read (tabs are kept within `folders`); the open folder's own delete drops it immediately. |
| Duplicate nicknames | Two tiles can read the same nickname; each tile's `aria-label` and `title` is its own name, and each close badge is named `Close {name}` for that nickname. The manager rows show the full path under each name to tell them apart. |
| Active tile clicked, `files` shown | No-op on desktop: the tile keeps focus and its accent fill; the listing, filter, selection, and status are untouched; no request and no settings write. On narrow, the first tap (`event.detail <= 1`, keyboard activation included) closes the open file drawer; later taps do nothing. |
| Active tile clicked, `manager` or `none` shown | The rail switches to `files` (`data-active-rail="files"`); no rescan; the active tile keeps its fill and focus. |
| Inactive tile clicked | `openTab` rescans, clears the filter and selection, saves, and switches the rail to `files`; the tile keeps focus and becomes the active tile. |
| Tile being dragged | The dragged `.edge-tab-wrap` takes `.drag-source` (`opacity: 0.5`) and keeps its 36×28 slot, so no other tile moves; `body.dragging` sets the grabbing cursor; the browser draws its own drag image; the close badge does not appear from the drag and never starts one. |
| Drop target | Exactly one slot carries `.drop-before` or `.drop-after`: a 2px `--accent` bar in the 4px gap above or below the slot (28px wide; 2×28px, vertical, at the left or right of the slot in the 360px row). No group outline. The marker is drawn for every slot index, including the dragged tile's own gap; dropping there is the no-op case. |
| Drop on itself or its gap | No-op: the marker may have shown at the dragged tile's own position; on drop the list is unchanged, nothing is written, no message, the drag state clears. |
| Drag cancelled | `Esc` or a drop outside the group: `dragend` clears `.drag-source`, the marker, and `body.dragging`; order, focus, and settings are unchanged. |
| Tile moved by keyboard | `Alt+↑`/`↓` moves the focused tile one slot; the tiles repaint in the new order, focus follows the tile to its new position (scrolled into view if needed), the status line shows `Moved {name} to position {n} of {count}.`, and `{ root, tabs }` is saved. The active tile keeps its `--accent` fill and `aria-current="true"` wherever it moved. |
| Keyboard move at an end | First tile with `Alt+↑`, or last tile with `Alt+↓`: no change, no write, no message; focus stays on the tile. |
| Reorder save fails | The previous order returns (the tiles repaint from it) and the status line reports `Could not save the tab order. Try again.` in `--danger`; the active tile and the open file are unchanged. |
| 360px | The strip is a 56px horizontal row: manager toggle, separator, then a horizontally scrolling slot row; the toggle stays at the left; a slot's close badge shows on hover or focus as on the vertical strip. The drag marker is the same pair of classes turned to the row's axis (a 2×28px bar in the 8px slot gap); `Alt+↑`/`↓` reorder the row too. |
| Dark theme | Tokens only: `--accent`, `--accent-fg`, `--text-muted`, `--row-hover`, and `--surface` all have dark values. The badge's `--surface` disc reads over the dark `--accent` fill (7.5:1 with `--accent-fg` text). The insertion marker is `--accent`, the same token as the active fill and the focus ring. |

Manager edit form, icon field:

| State | What renders |
| --- | --- |
| Icon is `Letter (…)` | The first tile is checked: `--accent` fill, `--accent-fg` letter; its `sr-only` text and `title` read `Letter ({letter})` from the live draft; the preview tile shows the same letter. |
| Icon is saved | That id's tile is checked with the accent fill and its 16px glyph in `--accent-fg`; the preview tile shows the same glyph; the letter tile still shows the draft letter. |
| Tile hover (unchecked) | `--row-hover` fill, `--text` glyph. A checked tile keeps its accent fill under the pointer. |
| Tile focus | The checked tile — focus and check move together in the radio group — carries the shared 2px `--focus-ring` outline with 2px offset, drawn outside the 24px tile inside the grid gap and the picker padding. |
| Nickname or path typed | The letter tile's glyph, its sr-only name and its `title` update live (`Letter ({letter})`), and so does the preview tile when the letter radio is checked; a checked icon tile and its preview are unaffected. |
| Nickname cleared | The letter falls back to the base name of the path draft. |
| 180px | 4 columns; 33 tiles need 9 rows, the 90px cap shows three and scrolls vertically; a sliver of the fourth row shows. No horizontal scroll. |
| 280px | 8 columns; 5 rows (8, 8, 8, 8, 1); the 90px cap shows three and scrolls vertically; a sliver of the fourth row shows. |
| 520px | 16 columns; three rows (16, 16, 1) fit the 90px cap exactly — no scrollbar. |
| 360px viewport (narrow drawer) | The drawer is 304px wide (viewport minus the 56px strip): inner 279px, picker 9 columns, four rows (9, 9, 9, 6); the 90px cap shows three and scrolls vertically. At 320px the drawer is 264px and the picker is 7 columns. |
| Dark theme | Tokens only: checked tile `--accent` with `--accent-fg` (7.5:1), unchecked `--text-muted` on `--bg` inside the picker box. |
| Option name | Never visible text: the sr-only span and `title` carry it (`Letter (D)`, `Code`, …). |

Narrow drawer (≤760px, decision 27):

| State | What renders |
| --- | --- |
| Boot, stored rail choice exists | `data-active-rail="none"`: strip + pane at full height; no drawer, no scrim. The stored choice is untouched and returns above 760px. |
| First visit (no stored value) | The manager drawer is open over the pane with the scrim to its right, as the desktop default; `manager` is stored. |
| Drawer open (`manager` or `files`) | The sidebar is an absolute panel from the strip to the bottom, `width: min(360px, calc(100vw - 56px))`, `--surface`, 1px `--border` right edge, `--shadow`, above the scrim; the scrim (`--scrim`) covers the remaining pane area; the pane keeps its full height behind and carries `inert` (not focusable or exposed behind the scrim). |
| Scrim pressed | The drawer closes (`none`, no storage write on narrow); `inert` is removed from the pane; focus moves to `#manager-toggle`. |
| Header close pressed | Same as the scrim: the drawer closes (`none`, no storage write on narrow), `inert` is removed, focus moves to `#manager-toggle`. The close button sits at the top-right of the drawer, above the add group or filter row. |
| `Escape` | Closes the drawer (`none`, no storage write) and focuses `#manager-toggle` **only** when the press reaches the document unconsumed and no modal/menu owns it: the open edit form cancels the edit and the non-empty filter clears itself first (both `preventDefault()` + `stopPropagation()`, leaving the drawer open); an active tile drag, a `<dialog open>` (command palette), or the shell account menu suppresses the drawer close. The add form has no `Escape`: the drawer closes and its draft is kept for the return. |
| File chosen from the list | The drawer stays open while the probe runs; when it succeeds the drawer closes (`none`, no write), the pane takes focus on `#tool-frame` (visible focus ring on the frame), and the file renders at full height. Already-selected file: closes and focuses at once. |
| File choice fails | The drawer stays open and focus stays on the row; the status line shows the error. A stale probe leaves both alone. |
| Resize to narrow while a drawer is open | The drawer closes to `none`; `inert` is removed; if focus was inside the drawer or scrim it moves to `#manager-toggle`; storage is unchanged. Resize back above 760px: the resolved stored rail reopens as the column sidebar, `inert` is never left on the pane, and focus is not moved. |
| Many files, manager rows, edit form | The same internals scroll inside the drawer; the add form stays pinned above the saved list, the file list scrolls in `files`. |
| Drawer open on a 760px viewport | Drawer 360px, scrim the rest; everything else identical to 360px. |

Both rails closed (`none`): the strip and the pane only. The manager toggle is
dimmed and titled `Show the folder manager`. This is the reading state — full
width, no rail — and it is one press away from the manager, or one tile click
away from the file rail.

Restoring: `rails.init()` applies the stored rail before settings arrive and
never changes it afterwards. `restore()`, `renderAll`, and a failed request update the
contents of whichever rail is open; none of them opens or closes a rail. On
narrow the boot rule above applies instead (closed when a choice is stored).

An open row edit when the manager is switched away: the form, its draft, and
`state.editing` are untouched and the row still shows the editor when the
manager returns. Focus stays on the toggle; `Escape` still cancels once the form
has focus.

## Responsive

The one-rail rule holds at every width. Above 760px the open rail is a column
track; at ≤760px it is an **overlay drawer** over the pane (decision 27). The
media block changes the axis and the sidebar's role; the pane keeps the full
height under the strip in every state.

```css
@media (max-width: 760px) {
  .layout { display: flex; flex-direction: column; position: relative;
    --drawer-w: min(360px, calc(100vw - var(--handle-w))); }
  .edge-strip { flex: 0 0 var(--handle-w); flex-direction: row;
    justify-content: flex-start; gap: var(--space-2); width: auto;
    padding: 0 var(--space-2); border-right: 0;
    border-bottom: 1px solid var(--border); }
  .edge-toggle, .edge-sep { margin-right: 0; }
  .edge-sep { width: 1px; height: 20px; }
  .edge-tabs { flex: 1 1 auto; min-width: 0; width: auto; flex-direction: row;
    align-items: center; align-self: stretch; gap: var(--space-2); padding: 0 4px;
    overflow-x: auto; overflow-y: hidden; scroll-padding: 0 var(--space-1); }
  .edge-tab-wrap.drop-before::before,
  .edge-tab-wrap.drop-after::after { top: 0; bottom: auto; width: 2px;
    height: 28px; }
  .edge-tab-wrap.drop-before::before { left: -4px; }
  .edge-tab-wrap.drop-after::after { left: auto; right: -4px; }
  /* closed by default, including the pre-JS first paint */
  .sidebar { display: none; position: absolute; top: var(--handle-w); bottom: 0;
    left: 0; width: var(--drawer-w); min-height: 0; max-height: none;
    border-right: 1px solid var(--border); border-bottom: 0;
    box-shadow: var(--shadow); z-index: 3; }
  body[data-active-rail="manager"] .folder-manager,
  body[data-active-rail="files"] .rail { display: flex; }
  .rail-scrim { position: absolute; top: var(--handle-w); bottom: 0;
    left: var(--drawer-w); right: 0; padding: 0; border: 0; border-radius: 0;
    background: var(--scrim); z-index: 2; cursor: pointer; }
  body[data-active-rail="manager"] .rail-scrim,
  body[data-active-rail="files"] .rail-scrim { display: block; }
  #rail-resizer { display: none; }
  .pane { flex: 1 1 auto; }
  .pane-header { flex-wrap: wrap; gap: var(--space-2); }
  .pane-path { flex: 1 1 100%; }
  .pane-actions { flex: 1 1 100%; flex-wrap: wrap; }
  .tool-frame:focus-visible { outline: 2px solid var(--focus-ring);
    outline-offset: -2px; }
}
```

- The strip is still a 56px horizontal row (`var(--handle-w)`): the manager
  toggle at the left, the separator as a vertical 1×20 hairline, then the slot
  row, which takes the remaining width and scrolls sideways. The toggle and the
  separator never scroll away. The `margin-right: 8px` the toggle and separator
  carry in the column is reset to 0 in the row — in a row `gap: var(--space-2)`
  already separates them, and the margin would push the group off. A 28px tile
  in a 56px row has about 13px above and below, so its focus ring and the
  badge's 4px halo are never clipped vertically; the horizontal scroll container
  carries 4px side padding and `scroll-padding: 0 var(--space-1)` for the same
  reason. `.edge-tabs` also gets `align-self: stretch` in the row: the strip's
  `align-items: center` otherwise shrinks the group to the 28px tile height, so
  `overflow-y: hidden` clips the 4px focus ring and badge halo above and below;
  stretched, the 56px row gives them room. The slot stays 36×28, so a shown
  badge overhangs its tile's right edge into the 8px gap between slots and
  never covers the next tile.
- The existing narrow pane-header rules stay in this block unchanged: the
  header wraps, `.pane-path` takes its own full row, and `.pane-actions` wraps
  on the next row. Do not drop them when replacing the block.
- One rule for both sidebars, `.sidebar`, because they are the same box: same
  absolute frame under the strip, same `--drawer-w` width, same right hairline,
  same `--shadow`, same `z-index: 3`, same closed-by-default `display: none`.
  Do not split the selector again — a manager-only rule is what the unified
  framework removes.
- `.sidebar { display: none }` in this block also covers the pre-JS first paint:
  with no `data-active-rail` on `<body>` neither drawer is shown, so the narrow
  page never flashes the manager over the pane before `rails.init()` runs. The
  two `body[data-active-rail=…]` rules are the only ways a drawer shows.
- `--drawer-w` is a block-local variable, not a token: `min(360px, calc(100vw -
  var(--handle-w)))`. At a 360px viewport the drawer is 304px and the scrim is
  the remaining 56px; at 320px it is 264px and 56px; at 700px it is 360px and
  340px. The sidebar's internal padding, gap, and children are unchanged from
  the desktop column, so the manager's add group pins above a scrolling saved
  list and the file rail's list scrolls as before.
- The scrim (`#rail-scrim`) is a native button covering only the pane area to
  the right of the drawer, from the strip to the bottom, with `--scrim` and
  `z-index: 2`. It is shown only while a rail is open, is not in the tab order
  while hidden, and is reachable by pointer and keyboard (`Close the sidebar`);
  `Escape`, the manager toggle, and the drawer's own header close button
  (Sidebar header) do the same thing. No focus trap: the drawer is
  a non-modal panel, the strip stays reachable, and `Tab` moves from the strip
  into the drawer (its header close button first), then the scrim, then the
  pane.
- **Closing the open drawer on a phone** leaves the strip and the full-height
  pane. The manager toggle stays at the top and brings the manager back; a tile
  brings the file rail back; choosing a file closes the drawer. The pane is
  never compressed: at 360 × 640 the pane is 532px tall (640 − 52 app bar − 56
  strip) with or without a drawer open, instead of a 300px pane under a 288px
  sidebar.
- One JS `matchMedia("(max-width: 760px)")` query in `rails.js` mirrors this
  block (same 760px breakpoint, one query, passed in the `createRails` config as
  `narrow.query`). It is the only width listener: on entering the narrow range
  the controller applies `none` without writing storage; on leaving it applies
  the stored value without writing storage. It is not used for the drop axis —
  that still comes from the group's computed `flex-direction` (decision 24).
- The width is ignored on the drawer: the width is `--drawer-w`, the resizer is
  hidden, and a stored `--rail-w` only matters again above 760px.
- The slot row scrolls horizontally at this width and never wraps; with many
  folders the toggles and the separator stay at the left while the slots move
  under them. The tiles are the same 28×28 on the phone; the 56px row is also
  the touch-target height. No tile is removed from the tab order — a focused
  tile is scrolled into view by the browser. A shown close badge (hover or
  focus) still overhangs its tile's right edge by 8px inside the 36px slot; the
  row's 8px gap is wider than the badge's 4px ring, so a badge never touches the
  next slot.
- There is no strip in the pane at any width, so no media rule is needed for the
  open folders: the pane is only the header and the iframe.
- Reorder in the 360px row: the same `.drop-before`/`.drop-after` classes on the
  neighbour slot draw a 2×28px `--accent` bar in the row's 8px gap (left or
  right of the slot) instead of the column's horizontal bar; the marker's
  position comes from the CSS block above, and the drop index compares
  `clientX` with the slot's midpoint because the group's computed
  `flex-direction` is `row`. The dragged slot still drops to 50% opacity.
  `Alt+↑`/`Alt+↓` move a tile in the row too — the horizontal pair is not bound
  at any width (decision 25). Native drag on a phone has no touch path: touch
  drag is unsupported, as on the home page.
- The icon picker needs no media rule: the drawer's own width gives the same
  `auto-fill` grid at a narrower box. At a 360px viewport (drawer 304px, sidebar
  inner 279px, form inner 263px, picker content 253px) it is 9 columns and the
  33 tiles take four rows (9, 9, 9, 6), which scroll inside the 90px cap; at
  320px (drawer 264px, inner 239px, picker content 213px) it is 7 columns. The 24px tiles,
  the 4px gap, the 4px padding, and the 90px cap are the same at every width;
  only the column count changes (4 at 180px, 8 at 280px, 16 at 520px).

## Microcopy

| Where | Text |
| --- | --- |
| Manager toggle name | `Toggle the folder manager` |
| Sidebar titles | `Folder manager` (manager); the open workspace's name — nickname or path base, the edge tile's label — or `Files` when none is open (file rail) — the header's `h2` |
| Manager header close name and title | `Close the folder manager` (both `aria-label` and `title`) |
| File rail header close name and title | `Close the file list` (both `aria-label` and `title`) |
| Drawer scrim name (narrow only) | `Close the sidebar` (its title is the same) |
| Manager toggle title | `Hide the folder manager` / `Show the folder manager` |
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
| Row open button name | `Open {name}` (includes the folder name) |
| Row open button title | the folder's full path |
| Edit button name | `Edit {name}` |
| Remove button name | `Remove {name}` |
| Manager empty list | `No saved folders yet. Add one above.` |
| Limit | `You can save up to 50 folders.` |
| Reload button name and title | `Reload the file list` |
| Reload failed (status line) | server text, else `Could not reload the file list. Try again.` |
| Rail empty, no folders | `No folders saved yet. Add one in the folder manager.` |
| Rail empty, no folder open | `Open a folder from the folder manager or the open-folder tiles.` |
| Rail empty, no HTML | `No .html files in this folder.` |
| Rail empty, no match | `No files match "{filter}".` |
| Delete notice (open folder) | `Folder removed. Choose another folder to list its files.` |
| Sort label | visually hidden: `Sort files` |
| Sort options | `Name`, `Newest`, `Path` |
| Edge group name | `Open folders` (`role="group"`, not a landmark) |
| Edge tile name | `Show {name}` |
| Edge tile title | `{name}` — the folder's nickname, or `baseName(path)` |
| Edge tile letter | first character of the label, uppercased; no spoken text (the name is `Show {name}`) |
| Close badge name and title | `Close {name}` |
| Tile shortcut | `aria-keyshortcuts="Alt+ArrowUp Alt+ArrowDown Backspace Delete"` — the first pair moves the focused tile, the second pair closes it |
| Move receipt (status line) | `Moved {name} to position {n} of {count}.` — 1-based position; shown after a drag drop and after a keyboard move |
| Reorder save failed (status line) | `Could not save the tab order. Try again.` |
| Move at an end, drop on itself, cancelled drag | no message |
| Tile whose folder is no longer saved (status line) | `That folder is no longer saved.` |
| Closing the last tile | no message |
| Icon field label | `Icon` (names the radio group through `aria-labelledby`) |
| Icon field, letter option | `Letter ({letter})` — `{letter}` follows the nickname/path draft; its sr-only text and `title` |
| Icon option names | `Code`, `Chip`, `Book`, `Chart`, `Doc`, `Image`, `Folder`, `Star`, `Terminal`, `Gear`, `Waveform`, `Bug`, `Home`, `Clock`, `Wrench`, `Database`, `Calendar`, `Camera`, `Cloud`, `Flask`, `Globe`, `Key`, `Layers`, `Link`, `Lock`, `Mail`, `Music`, `Puzzle`, `Rocket`, `Search`, `Shield`, `Video` — each the sr-only text and the `title` of its tile |
| Icon option glyph | the 16px `.edge-icon` SVG, `aria-hidden`; no visible name under a tile |

## Accessibility

- Two labelled `aside` regions exist, `<aside id="folder-manager"
  aria-label="Folder manager">` and `<aside id="tool-rail" aria-label="Files">`,
  both carrying `.sidebar`, but only the open one is in the accessibility tree:
  the closed one is `display: none`. A landmark jump therefore lands in the
  sidebar the user can see, and the manager toggle's `aria-expanded` states
  whether the manager is open. Each aside opens with the shared
  `header.sidebar-header` (decision 28): an `h2` with the visible title
  (`Folder manager`; `Files`, kept in `#rail-heading` with the count) and one
  icon-only `button.sidebar-close` named `Close the folder manager` /
  `Close the file list` (title the same). The aside keeps `aria-label`; the
  file heading is not the aside's accessible name because its text changes with
  the open workspace. `#tool-list`'s `aria-labelledby="rail-heading"` names the
  listbox after that same visible title (the workspace name, or `Files`). The close button is a close control — no `aria-expanded`, no
  `aria-controls` — and is the first stop inside the open sidebar. Pressing it
  closes the sidebar (`none`) and moves focus to `#manager-toggle`, the same
  target as the scrim and `Escape`.
- The strip holds one disclosure button, the manager toggle — not a listbox or a
  radiogroup. It carries `aria-controls="folder-manager"` and `aria-expanded`
  that match the visible state exactly (`true` only in `manager`).
- A manager row is a native `<button class="folder-open">` named `Open {name}`
  beside two native icon buttons (`Edit {name}`, `Remove {name}`); no button is
  nested in another. Its accessible name includes the folder name and states
  the action; `Enter` and `Space` activate it natively. Its `title` is the full
  path. The row's `is-current` bar and tint stay visual only: the open folder is
  also stated by the active edge tile's `aria-current="true"`.
- There is no folder selector in the file rail; the folder is chosen from the
  edge tiles or the manager rows. The filter input keeps `aria-label="Filter
  files"`; the sort select keeps its visually hidden `Sort files` label; the
  reload button keeps `Reload the file list`.
- Icon-only buttons are named with their target: `Open Design tools`,
  `Edit Design tools`, `Remove Design tools`, and the manager toggle.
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
- Narrow drawer (decision 27): the drawer is the same labelled `<aside>`, so the
  landmark list is unchanged. No `role="dialog"`, no `aria-modal`, no focus
  trap. While a narrow drawer is open the pane (its header and iframe, fully
  covered by the scrim) is `inert`, so `Tab` and screen readers cannot reach
  controls hidden behind it; `inert` is removed when the drawer closes and is
  never present on desktop. The scrim is a native button named
  `Close the sidebar` (title same), shown only while a rail is open, and is
  reachable by pointer and keyboard; `Escape`, the manager toggle, and the
  drawer's header close button are the keyboard equivalents. `Escape` closes the drawer only when unconsumed and no
  modal/menu owns it: the edit form cancels, the non-empty filter clears, an
  active tile drag, `<dialog open>`, and the shell account menu all suppress
  it. Choosing a file closes the drawer on probe success and moves focus to
  `#tool-frame` (a visible `:focus-visible` ring on the frame); a failed probe
  leaves the drawer open and focus on the row. The scrim, `Escape`, and a
  resize-close move focus to `#manager-toggle`; the `restore()` path moves no
  focus.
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
- Rail body text is `--text-sm` (12.5px); the shared sidebar header title is the
  one exception at `--text-base` (14px), so it reads as the sidebar's name. The
  row is 42px tall and each action is 24×24 with a 4px gap, so the hit areas
  are larger than the glyphs.
- Each rail is keyboard-operable end to end: open a folder (manager row or edge
  tile), add, edit, delete, reload, filter, sort, move in the file list, close a
  tile, and reorder the tiles (`Alt+↑`/`↓`), with `Tab` alone (and the listed
  shortcuts). The hidden rail has no tab stops at all, so no tab sequence
  passes through an invisible control.
- The open-folder list lives only in the edge strip: a
  `role="group" aria-label="Open folders"` of `div.edge-tab-wrap` slots, each
  holding a native `<button class="edge-tab">` named `Show {name}` (`title` =
  the nickname, `aria-current="true"` on the active one only) and a sibling
  `<button class="edge-tab-close">` named `Close {name}` (`title` the same
  words). It is **not** `role="tablist"` / `role="tab"`: there is one shared
  view, no per-tab panel, and a close button inside a `role="tab"` breaks the
  tab pattern. Native buttons, no roving `tabindex`, no unmodified arrow keys
  (the `Alt+↑`/`↓` pair reorders; decision 25). The group is
  not a landmark: a set of folder switchers beside the manager toggle in the
  same strip is a group, not a page landmark.
- **Pointer drag is never the only way to reorder.** Every reorder a drag can
  make has the keyboard equivalent `Alt+↑`/`Alt+↓` on the focused tile: the tile
  is a native button in the tab order, the pair is advertised in
  `aria-keyshortcuts`, the move is announced by the status-line receipt, and
  focus follows the tile so repeated presses keep moving the same folder. The
  tile carries no `role`, no `aria-grabbed` (deprecated), and no drag handle
  button. Like the home page, native HTML5 drag and drop is desktop-pointer only
  — touch drag is not supported, and the keyboard pair is the accessible path.
- **A reorder changes position only.** A moved active tile keeps
  `aria-current="true"` and its `.is-active` fill at the new position because
  both are derived from `root === path`, not from the index; a moved inactive
  tile carries neither. No `aria-current`, `aria-label`, or `title` changes on a
  move, and no new live region is added: the move receipt uses the existing
  `#status` `role="status" aria-live="polite"` line.
- The letter or glyph inside a tile is not the name: `aria-label` overrides the
  text, and the SVG is `aria-hidden focusable="false"`. A button that only says
  `D` is not identifiable; `Show Design tools` says both the action and the
  folder. Two folders whose nicknames share a first letter therefore keep
  distinct names.
- The active tile carries `aria-current="true"`. The other tiles carry no
  `aria-current` attribute at all. The solid `--accent` fill is the visual half
  of the same `root === path` test, and it is present in every rail state
  (`manager`, `files`, `none`) so the open folder is always visible in the
  strip. The fill is not the focus indicator and the
  focus ring is not the active indicator: the fill is present whenever the
  folder is open, the ring only while a control has focus, and the two are
  separated by the ring's 2px offset.
- The close badge carries `aria-label` and `title` `Close {name}`, and its ×
  glyph is `aria-hidden`. It is hidden at rest with `opacity: 0; pointer-events:
  none` — not `visibility: hidden` or `display: none` — so it stays in the tab
  order and the accessibility tree: `Tab` from a tile reaches it, focus reveals
  it through `:focus-within`, and `Enter` or `Space` closes the entry.
- The tile also carries `aria-keyshortcuts="Alt+ArrowUp Alt+ArrowDown Backspace Delete"`:
  `Alt+↑`/`Alt+↓` move the focused tile one position (no
  `Ctrl`/`Meta`/`Shift`, no key repeat, `preventDefault`, an end is a no-op);
  `Backspace`/`Delete` (no modifier, no key repeat, `preventDefault`) close the
  entry, both because Mac keyboards label only Backspace. The handler only acts
  on events whose target is an `.edge-tab` inside `#edge-tabs`, never on the
  close badge.
- Two folders with the same nickname have the same tile `title`, `Show {name}`,
  and `Close {name}`; the manager rows show each folder's full path under its
  name so the two can be told apart there.
- Focus after a tab action is defined (table above): a tile click keeps focus
  on the tile (including the active-tile no-op and the rail-only switch); a
  close focuses the tile that took its place (the next tile down), else the
  tile above, else `#manager-toggle`. A keyboard move keeps focus on the moved
  tile at its new position; a drag drop moves no focus (focus stays where the
  drag started, or on the drag's source tile when it had focus before the
  drag). `renderTabs` re-focuses the matching
  control after a rebuild, so focus never falls to `<body>`; focus is never lost
  when the group is rebuilt. A manager row open and a successful add move focus
  to the new active tile because their own control is hidden by the switch; the
  restore path moves no focus.
- The tile and the close badge both take the shared 2px focus ring
  (`outline: 2px solid var(--focus-ring); outline-offset: 2px`), on active and
  inactive tiles alike. The tile's ring is drawn outside the 28×28 box, over the
  strip's `--surface`, so the active fill never sits under it. The badge's ring
  sits on a 4px `--surface` halo (`box-shadow: 0 0 0 4px var(--surface)`),
  because the badge overlaps the tile's top-right corner: the ring is painted on
  `--surface` even when the tile under the overlap is the active `--accent`
  fill. The group's 4px padding and `scroll-padding: var(--space-1)` keep both
  rings inside the scroll container.
- The tile is 28×28 — 4px larger than the 24px manager toggle and icon actions;
  its letter and glyph are 14px/22px. The 56px strip track — 1px hairline,
  ≤11px scrollbar, 4px padding each side, 36px slot — gives the tile 4px of
  focus-ring clearance on the left, 4px of vertical padding inside the scroll
  group, 8px of badge overhang with 4px of ring room on the right, and
  `scroll-padding: var(--space-1)` for a scrolled tile. Contrast pairs are the existing ones:
  `--text-muted` on `--surface`, `--text` on `--row-hover`, `--accent-fg` on
  `--accent` (5.2:1 light, 7.5:1 dark), and `--text-muted` on the badge's
  `--surface` disc. The active fill is never used for focus, and the manager
  row's `--row-selected` tint plus 2px accent bar is never reused for an active
  tile.
- The close badge is a 16×16 visible disc and its own 16×16 hit target, with
  `pointer-events: none` while hidden so it never takes a click meant for the
  tile; `Backspace`/`Delete` on the focused tile and `Enter`/`Space` on the
  focused badge are the keyboard paths to the same action. No danger colour:
  closing a tab is not destructive.

- The icon field is a native radio group named `Icon`: the visible
  `span.field-label#folder-edit-icon-label` names
  `div.folder-icon-picker[role="radiogroup"]` through `aria-labelledby`. Each
  choice is a `<label class="icon-option">` wrapping a native
  `<input type="radio" name="icon">`; the label's `sr-only` span holds the
  option name (`Letter (D)`, `Code`, …, `Database`, `Calendar`, …, `Video`),
  which is the radio's accessible name, and the same words are the label's
  `title` tooltip. The glyph (letter or 16px `.edge-icon` SVG) is `aria-hidden` and
  `focusable="false"`: a tile shows the picture, the sr-only text says the
  name. Native radios give one tab stop for the group, arrow keys that move
  and check together, `Space` to check, and the browser's checked state — no
  `role="radio"`, no listbox, no roving `tabindex`, no custom key handler.
- The checked tile is a solid `--accent` fill with an `--accent-fg` glyph, the
  same fill as the edge tile the choice produces (`--accent-fg` on `--accent`:
  5.2:1 light, 7.5:1 dark); hover is `--row-hover` + `--text` and never the
  fill. Focus is the shared 2px `--focus-ring` outline with 2px offset on the
  tile (`.icon-option-input:focus-visible + .icon-option-glyph`), drawn outside
  the 24px box inside the 4px gap and the picker's 4px padding;
  `scroll-padding: var(--space-1)` keeps it clear of the scrollport while the
  picker scrolls. The checked fill is not the focus indicator and focus does
  not fill the tile.
- The preview tile beside the `Icon` label is `aria-hidden`: it repeats the
  checked option, so it adds no spoken content. There is no `aria-label` on the
  radios and no visible option text relied on for their name. The picker has no
  error state and no `aria-invalid`: its value is always an allowlisted id or
  the empty letter value.
- The picker box is 140px wide at the 180px minimum and 130px inside its border
  and padding; its 24px tiles meet the app's icon-action size (the manager
  toggle, pencil, trash, and reload are the same 24×24), the whole label box is
  the hit target, and the picker scrolls vertically only (`overflow-x: hidden`).

## Implementation notes

This is the change from the current tree (file-list toggle, selector in the
rail, static manager rows): remove the selector and the file-list toggle, make
the manager rows open, and make tile and row clicks switch to the file rail.
`frontend/static/js/rails.js` needs **no** change for *that* change; it already
skips a rail whose toggle is absent (the narrow drawer change at the end of
this section does extend it). Files that change, in this order:

1. `docs/ui/tokens.md` — the one token value change is `--handle-w` (52px →
   56px). Its description is one 24px manager toggle, the separator, and the
   open-folder tiles (a 28px tile in a 36px slot); `--rail-w` stays the single
   width.
2. `frontend/templates/apps/html_render.html` —
   - In `.edge-strip`, delete the `#rail-toggle` button. Ship the manager toggle
     in the default `manager` state: `aria-expanded="true"` and
     `title="Hide the folder manager"`; keep `aria-controls="folder-manager"`.
     The `.edge-sep` and `#edge-tabs` stay as they are (`hidden`, empty).
   - In `#tool-rail`, delete the whole `.folder-picker` block (the `Folder`
     label, `#folder-select`, `#folder-picker-path`). Replace it with
     `<div class="rail-filter-row">` holding `#filter-input` and the existing
     `#reload-files` button (same id, class, `aria-label`, `title`, two-path SVG,
     and `disabled` at first paint). The `.rail-heading-row` is unchanged here
     (later replaced by the sidebar header and `.rail-sort-row`, decision 28).
   - `#folder-manager` is unchanged in the template; the row markup is built by
     `ui.js`.
3. `frontend/static/css/app.css` —
   - Default state: delete `.folder-manager { display: none }` and
     `body[data-active-rail="manager"] .folder-manager { display: flex }`; add
     `.rail { display: none }`,
     `body[data-active-rail="files"] .rail { display: flex }`, and
     `body[data-active-rail="files"] .folder-manager { display: none }` (the
     manager inherits `display: flex` from `.sidebar`, so the files state must
     hide it explicitly). The `none` rule hides `.folder-manager`, `.rail`, and
     `#rail-resizer`. Place these after `.sidebar`.
   - Delete `.folder-picker`, `.folder-picker-head`, `.folder-select`,
     `.folder-select:focus-visible`, `.folder-picker-path`. Keep the
     `.folder-reload` dim rules (`[aria-disabled="true"]`, `:disabled:hover`,
     `[aria-disabled="true"]:hover`).
   - Add `.rail-filter-row` (flex, centre, 8px gap) and
     `.rail-filter-row .filter { flex: 1 1 auto; min-width: 0; width: auto }`.
   - Make `.folder-info` a button reset (width 100%, border 0, transparent,
     `color: var(--text)`, `font: inherit`, `text-align: left`,
     `cursor: pointer`), add `.folder-open:hover { background: var(--row-hover) }`
     and `.folder-open:focus-visible` (shared ring). Keep the
     `.folder-item.is-current .folder-info` rule after the hover rule.
   - `.edge-toggle, .edge-sep` keep `margin-right: var(--space-2)`; no change to
     the 760px block.
4. `frontend/static/js/apps/html-render/ui.js` —
   - Delete `renderFolderSelect` (and its call in `renderAll`) and the
     `#folder-select` / `#folder-picker-path` lookups.
   - `folderRow(folder, isCurrent)`: build `<button type="button"
     class="folder-info folder-open" data-path=… aria-label="Open {name}"
     title={path}>` holding the `.folder-name` and `.folder-path` spans, instead
     of the `div.folder-info`; keep `.folder-actions` with the pencil and trash
     as siblings. `renderFolders`'s focus restore and `foldersKey` are unchanged
     (the key still needs `root`, `editing`, and each folder's path/name/icon).
   - `renderRail`: the no-open-folder empty message becomes
     `Open a folder from the folder manager or the open-folder tiles.`; the
     other messages, the heading, and `#reload-files` availability are unchanged.
5. `frontend/static/js/apps/html-render/index.js` —
   - `DEFAULT_ACTIVE_RAIL = "manager"`. In the `createRails` config, give the
     `files` entry `toggle: null` (no `#rail-toggle` exists) and keep the
     `manager` entry as it is; set `default: "manager"`. Do not add a hidden
     toggle.
   - `legacyRailValue`: add the explicit `!managerOpen && railOpen → "files"`
     branch before the `DEFAULT_ACTIVE_RAIL` fallback, so only both-open and
     unset/unset use the new `manager` default. `boot` keeps
     `migrateLegacyRails()` before `rails.init()`.
   - Delete the `#folder-select` change handler and the `fromSelect` option in
     `scan()` (its only caller). `scan()` becomes the add path only; `openTab()`
     already owns the saved-folder guard and the no-carry-over patch. Delete the
     `renderFolderSelect` import from `ui.js` if present.
   - `openTab(path)` returns `{ ok: true }` / `{ ok: false }` (false on every
     failure path).
   - `#edge-tabs` click handler: badge first as today; for a tile, read
     `activeRail = document.body.dataset.activeRail`, and:
     - `path !== state.root`: `const result = await openTab(path); if (result.ok) rails.open("files");`
     - `path === state.root && activeRail === "files"`: `return` (no-op)
     - `path === state.root && activeRail !== "files"`: `rails.open("files")`
     (no scan). Do not call `openTab` in the last two cases.
   - `openFromRow(path)` as in Switching by clicking a tile: `openTab`, then on
     success `rails.open("files")` and focus the tile (fallback
     `#filter-input`). The `#folder-list` delegated click handler checks
     `.folder-edit`, `.folder-remove`, `.folder-edit-cancel` as now, then
     `closest(".folder-open")` → `openFromRow(path)`.
   - Add form submit success: replace `rails.open("files")` +
     `focusVisible([el("folder-select"), el("rail-toggle")])` with
     `rails.open("files")` + focus the new folder's `.edge-tab[data-path]`,
     falling back to `el("filter-input")`.
   - `/` shortcut: keep `rails.open("files")` then `el("filter-input").focus()`.
   - `focusAfterRemove` already ends at `el("manager-toggle")`; drop any
     `#folder-select` / `#rail-toggle` references.
   - `reloadFiles` and its `#reload-files` wiring are unchanged.
   - Delete any remaining `#rail-toggle`, `#folder-select`, or `.folder-picker`
     reference in the module.
6. `frontend/static/js/apps/html-render/state.js` — no change. The rail choice is
   a browser preference like the theme and the width, not app settings.

Tests: markup assertions that there is no `#rail-toggle`, no `#folder-select`,
no `#folder-picker-path`, and no `.folder-picker` in the page; that
`#manager-toggle` ships `aria-expanded="true"` and `title="Hide the folder
manager"`; that `#reload-files` sits inside `.rail-filter-row` and ships
`aria-label="Reload the file list"`, the same `title`, and `disabled`; and that
a static manager row (if any fixture renders one) uses `button.folder-open` with
`aria-label="Open {name}"` beside the pencil and trash. Behaviour tests: first
visit opens `manager`; a stored `files`/`none` wins; legacy file-only migrates to
`files` and both-open to `manager`; inactive tile click opens and switches to
`files`; active tile click with `files` shown is a no-op (no request, no filter
clear, no close); active tile click with `manager`/`none` shows `files` without
a request; manager row button opens the folder, adds its tile, switches to
`files`, and focuses the tile; pencil and trash do not open; failed row open
keeps the manager open.

Rules that are easy to miss:

- `renderFolders` must not rebuild the list while the row named by
  `state.editing` is already in the edit state in the DOM. Typing in the filter
  or any unrelated `set()` would otherwise destroy an open draft. Rebuild when
  `editing` changes, when no edit row exists, or when the edit row's
  `data-path` differs. Closing the edit (`editing = null`) always rebuilds.
- Build all text with `textContent`. The path and nickname are user data and
  must never reach `innerHTML`.
- Reload must not call `scan()`. `scan()` resolves the path, resets `filter` and
  `active`, touches `folders`, and writes settings; the reload keeps all of them
  and only replaces `token`, `tools`, and `truncated`. Call `rescan(state.root)`
  and set those three plus the clamped `active` and the re-checked `selected`.
- The active tile click must be checked before any network call: with `files`
  shown it returns before `openTab`; with `manager`/`none` it calls
  `rails.open("files")` and no `openTab`. Only a tile for another folder runs
  `openTab`.
- Opening a folder from a row or tile must switch the rail only after `openTab`
  reports success; a failed open leaves the rail where it was.
- The row open button must not contain the pencil or trash: they are sibling
  buttons in `.folder-actions`. `closest(".folder-open")` on a click on an action
  must never match.

No backend change is needed: `PUT /apps/html-render/api/settings` already
accepts `root`, `last_tool`, and an ordered `folders` array of `{path, name}`,
and validates paths, directories, name length, and `MAX_SAVED_FOLDERS`.

### Open-folder tabs and per-folder icon

These are already in the tree; this change only alters the tile click rule
(decision 23), the strip's toggle count (one), and the selector removal above.
The invariants to keep:

1. `docs/ui/tokens.md` — `--handle-w` is 56px (one toggle, separator, 36px tile
   slots); no new token. `--accent` / `--accent-fg` remain the active tile's
   fill (plus primary buttons), and the icon picker's checked tile uses the
   same fill because it previews that tile (Visual icon picker below).
2. `frontend/templates/apps/html_render.html` — `.edge-sep` and `#edge-tabs`
   ship `hidden`, `role="group"`, `aria-label="Open folders"`, and empty; the
   module fills the group. No `#folder-tabs`, no nav, no tab strip in the pane.
3. `frontend/static/css/app.css` — `.edge-toggle` and `.edge-sep` keep
   `margin-right: var(--space-2)` so the toggle, separator, and 36px tile slot
   share one centreline; the shared tile rule is `.edge-tab`,
   `.folder-icon-preview`, and `.icon-option-glyph` (24px, `--text-sm`), and
   `.edge-tab` then sets
   28×28, `--text-base`, with `.edge-tab .edge-icon` at 22px;
   `.edge-tab.is-active` is solid `--accent` + `--accent-fg` after `:hover`; the
   close badge is a 16px `--surface` disc revealed by `opacity` and
   `pointer-events` only (never added to the `.folder-edit, .folder-remove,
   .folder-reload` list). The 760px block keeps `.edge-toggle, .edge-sep {
   margin-right: 0 }`, the vertical `.edge-sep`, and the horizontal
   `.edge-tabs` row.
4. `frontend/static/js/apps/html-render/ui.js` — `FOLDER_ICONS` and
   `FOLDER_ICON_LABELS` beside `PENCIL_PATHS` / `TRASH_PATHS`;
   `renderTabs(current)` builds one `div.edge-tab-wrap` per path with
   `button.edge-tab` (`data-path`, `aria-label="Show {name}"`, `title`,
   `aria-keyshortcuts="Alt+ArrowUp Alt+ArrowDown Backspace Delete"`, `aria-current` and `.is-active` on
   the active one only, letter or icon child) and `button.edge-tab-close`
   (`data-path`, `aria-label` and `title` `Close {name}`, 10px cross SVG); keys
   on `root`, `tabs`, and each tabbed folder's label and icon id; restores focus
   on `.edge-tab` / `.edge-tab-close` by class and `data-path`; scrolls the
   active tile into view when the active path changes; all text by
   `textContent`.
5. `frontend/static/js/apps/html-render/index.js` — `restore()` normalises tabs
   and icons; `openTab`, `closeTab`, `focusTabAt` as specified above;
   `removeFolder` / `saveEdit` keep `tabs` in their writes; the `#edge-tabs`
   delegated `keydown` handler handles `Backspace`/`Delete` on an `.edge-tab`
   target (no modifier, not repeat, `preventDefault`).
6. `docs/contracts/api.md` (handled separately) documents `tabs` and
   `folders[].icon`; the backend validates both. No backend change here.

Hard rules:

- `renderTabs` must not rebuild on every `set()`. A filter keystroke, a scan
  flag, or a status message leaves the group alone; key on `root`, `tabs`, and
  the labels and icon ids.
- `openTab` must not pass through `scan()`'s carry-over: `listingPatch` keeps
  `selected` when the rel is still listed, and an open explicitly clears
  `selected`, `toolUrl`, and `filter`. Same request, different patch. The active
  tile click never calls `openTab`.
- One renderer, one key, one list. The tiles are the only rendering of
  `state.tabs`; do not keep a second key or a second output for a strip.
- The badge is revealed with `opacity` and `pointer-events` only — never
  `display: none`, `visibility: hidden`, or the `hidden` attribute — or the
  keyboard loses the close control. The keydown shortcut ignores
  `event.repeat` and only acts on an `.edge-tab` target inside `#edge-tabs`.
- The edge tile's name is `aria-label="Show {name}"`, not its letter text, and
  the active tile alone carries `aria-current="true"`. The badge is
  `Close {name}` in both `aria-label` and `title`.
- The letter is derived from the label the tile shows (nickname, else base
  name), so a nickname edit or a folder delete changes the tile's letter without
  any stored icon. Do not cache the letter in settings.
- `renderPane` controls only `#pane-header` and `#tool-frame`; the tiles live in
  `.edge-strip`, which `renderPane` does not touch.

### Visual icon picker and thirty-two icons

This is the change from the current tree, where the edit form has a native
`<select>` of nine names and the allowlist has eight ids. The picker and the
allowlist end at thirty-two ids (decisions 20, 21, and 26); the counts below
are for that set — the letter plus 32 icons is 33 tiles.

1. `backend/config.py` — `FOLDER_ICONS` grows to the thirty-two ids in Folder
   icon table order (`code`, `chip`, `book`, `chart`, `doc`, `image`,
   `folder`, `star`, `terminal`, `gear`, `waveform`, `bug`, `home`, `clock`,
   `wrench`, `database`, `calendar`, `camera`, `cloud`, `flask`, `globe`,
   `key`, `layers`, `link`, `lock`, `mail`, `music`, `puzzle`, `rocket`,
   `search`, `shield`, `video`). Validation is unchanged: an id in the tuple
   is stored, anything else is rejected on write and normalised to `null` on
   read (`_folder_icon` in `backend/apps/html_render/blueprint.py`). No other
   backend change. The sixteen ids from decision 26 are appended after
   `database`; the existing sixteen keep their positions.
2. `frontend/static/js/apps/html-render/ui.js` —
   - `FOLDER_ICONS` and `FOLDER_ICON_LABELS` gain the new ids with the paths
     and names in the Folder icon table, appended in table order after the
     existing eight (the embedded-systems eight, then the sixteen of decision
     26 after `database`). `FOLDER_ICON_IDS` is `Object.keys(FOLDER_ICONS)`,
     so the tile order follows the table without a second list.
   - `folderEdit`: delete the `<select>`, the letter `<option>`, the
     `.folder-icon-field` wrapper, and `iconLabel.htmlFor`; nothing reads
     `#folder-edit-icon` any more. Build instead: `div.folder-icon-head`
     holding `span.folder-icon-preview` (`aria-hidden`) and
     `span.field-label#folder-edit-icon-label` with text `Icon`; then
     `div.folder-icon-picker` with `role="radiogroup"` and
     `aria-labelledby="folder-edit-icon-label"` holding one
     `label.icon-option` per choice, letter first.
   - Per option: `input.icon-option-input` (`type="radio"`, `name="icon"`,
     `value` `""` or the id, `checked` on the saved choice), then
     `span.icon-option-glyph` (`aria-hidden`) holding the letter as text or
     `icon(FOLDER_ICONS[id], { className: "edge-icon", size: 16 })`, then
     `span.sr-only` with `Letter (${letter})` or `FOLDER_ICON_LABELS[id]`; the
     label's `title` is the same words. All text by `textContent`; no
     `innerHTML`, no inline style, no inline script.
   - One `updateIconPreview()`: recompute the letter from the trimmed nickname
     or the base name of the path draft; read the choice from
     `picker.querySelector(".icon-option-input:checked").value`; rewrite the
     preview tile (letter, or the chosen id's 16px `.edge-icon`); rewrite the
     letter tile's glyph text, its `sr-only` text, and its `title` as
     `Letter (${letter})`. Listen to `input` on the path and nickname inputs
     and to one `change` listener on the picker (`change` bubbles from the
     radio). No per-option listeners.
   - Save: read the checked radio's `value`; `""` becomes `icon: null`.
     `saveEdit`'s paths, writes, and focus are unchanged.
3. `frontend/static/css/app.css` —
   - Add `.icon-option-glyph` to the shared tile rule that already carries
     `.edge-tab` and `.folder-icon-preview` (box, radius, transparent
     background, letter typography); keep the preview's `--surface-2` fill and
     1px `--border`.
   - Delete `.folder-icon-field`, `.folder-icon-select`, and
     `.folder-icon-select:focus-visible`.
   - Add `.folder-icon-head` (with its `.field-label { margin-top: 0 }`),
     `.folder-icon-picker`, `.icon-option`, `.icon-option-input`,
     `.icon-option-glyph`, then the hover, `:checked +`, and
     `:focus-visible +` rules in that order — the checked rule after the hover
     rule so the fill holds under the pointer.
4. `frontend/templates/apps/html_render.html` — no change: the edit form is
   built by `folderEdit()` in `ui.js`, and the add form has no icon field.
5. Tests — edit-form markup: a `role="radiogroup"` picker named
   `folder-edit-icon-label`; 33 `label.icon-option`, letter `value=""` first,
   then the thirty-two ids in allowlist order; exactly one `checked` radio; no
   `<select>` and no `#folder-edit-icon` in the form; each option has an
   `sr-only` name and a matching `title`; the glyph SVG is `aria-hidden`.
   Behaviour: choosing a tile updates the preview; typing a nickname updates
   the letter tile, its name, and its title; Save writes the id or `null` and
   only `{ folders }` when the path is unchanged. Backend: the thirty-two ids
   are accepted, an unknown id is rejected on write and reads back as `null`.
6. Docs — this file, `docs/ui/components.md` (Folder icon picker),
   `docs/ui/pages.md` (per-folder icon bullet), and `docs/ui/tokens.md`'s
   `--accent` fill rule naming the picker's checked tile.

Expanding from sixteen to thirty-two (decision 26) is additive in the tree:
append the sixteen ids after `database` in `backend/config.py` and in both
`FOLDER_ICONS` and `FOLDER_ICON_LABELS` in `ui.js`, with the paths and labels
from the Folder icon table. No CSS, template, picker markup, or endpoint
change: the grid, the 24px tiles, the 90px cap, and the radio group already
handle 33 tiles. The picker scrolls at 180px (nine rows) and 280px (five rows)
and fits its three-row cap at 520px (16, 16, 1); the narrow drawer at 360px
(9 columns) scrolls (decision 27). The
test count moves from 17 to 33 options and the allowed-id list gains the same
sixteen ids.

Hard rules:

- One tab stop for the picker: native radios with the same `name`, not a
  button grid, not roving `tabindex`, not a listbox. Do not add key handlers
  for arrows or `Space` — the browser already has them.
- The glyph is the visible content and the name is the `sr-only` text plus
  `title`; never a tile whose only name is an `aria-label` on a `div`, and
  never a visible name column that pushes the grid past three columns at 180px.
- `max-height: 90px`, `overflow-y: auto`, `overflow-x: hidden` on the picker;
  no horizontal scroll at any width.
- The checked tile is the solid `--accent` fill with `--accent-fg`, declared
  after `:hover`; no border, tint, or ring as a second checked cue.
- No native `<select>`, popup, dialog, or popover for the icon, and no
  free-text icon id.
- The allowlist is one list, thirty-two ids, shared by the backend constant
  and `FOLDER_ICONS` insertion order; do not reorder the original eight or the
  sixteen ids from before decision 26, and append new ids only at the end.

### Reordering the open-folder tiles

This change adds a reorder to the tile list that is already in the tree. No
backend change: `PUT /apps/html-render/api/settings` already accepts `{ root,
tabs }` with an ordered `tabs` array. Files that change, in this order:

1. `frontend/static/js/apps/html-render/ui.js` — `renderTabs`:
   - `tile.draggable = true` on each `button.edge-tab`; nothing on the wrapper
     and nothing on `button.edge-tab-close`.
   - `tile.setAttribute("aria-keyshortcuts", "Alt+ArrowUp Alt+ArrowDown
     Backspace Delete")` in place of `"Backspace Delete"`.
   - `tabsKey` needs no change: it already serialises `current.tabs` in order,
     so a reorder changes the key and rebuilds the group. Focus restore by class
     and `data-path` already carries a focused tile across the rebuild — that is
     what keeps focus on a keyboard-moved tile. Add one `scrollIntoView({ block:
     "nearest", inline: "nearest" })` on the moved tile when it is the active
     element after a rebuild (or let the keyboard handler call it; one place
     only).
2. `frontend/static/js/apps/html-render/index.js`:
   - Constants beside the other module constants: `TABS_MIME =
     "application/x-webtools-tabs"`, `TEXT_MIME = "text/plain"`,
     `DROP_BEFORE_CLASS = "drop-before"`, `DROP_AFTER_CLASS = "drop-after"`,
     `DRAG_SOURCE_CLASS = "drag-source"`, `DRAGGING_CLASS = "dragging"`,
     `SAVE_ORDER_FAILED_MESSAGE = "Could not save the tab order. Try again."`;
     module state `let draggedPath = null;`.
   - Pure helpers: `reorderTabs(tabs, from, to)` (splice out, splice in),
     `hasTabsPayload(event)` (`Array.from(transfer.types).includes(TABS_MIME)`),
     `dropIndex(group, clientX, clientY)` (the `.edge-tab-wrap` rects; axis
     from `getComputedStyle(group).flexDirection === "row"`; midpoint rule;
     before first → 0, after last → `n`, else nearest midpoint),
     `markTabDrop(index)` (clear both classes on every wrap; add
     `DROP_BEFORE_CLASS` to wrap `index` when `index < n`, else
     `DROP_AFTER_CLASS` to wrap `n - 1`), `cleanupTabDrag()` (remove
     `DRAG_SOURCE_CLASS` and both markers from every wrap, remove
     `body.dragging`, `draggedPath = null`).
   - `moveTab(path, to)` exactly as in Reordering the tabs: bounds and
     `to === from` guard before any `set`; optimistic `set({ tabs: next })`; save
     `{ root: state.root, tabs: next }` through `client.saveSettings`; receipt
     `notice` only when `state.tabs === next`; on catch restore `tabs: previous`
     only when `state.tabs === next` and set `error: SAVE_ORDER_FAILED_MESSAGE`
     (otherwise only set the error).
   - DOM wiring on `#edge-tabs`: `dragstart` (target must be an `.edge-tab`;
     otherwise `preventDefault()` and return; set `effectAllowed = "move"`,
     payload, `draggedPath`, `body.dragging`, `.drag-source` on that wrap);
     `dragover` (ignore without payload; `preventDefault()`,
     `dropEffect = "move"`, `markTabDrop(dropIndex(...))`);
     `drop` (ignore without payload; `preventDefault()`; compute `index`,
     `to = index > from ? index - 1 : index`; `cleanupTabDrag()`; `moveTab(path,
     to)`); `dragend` → `cleanupTabDrag()`, and a `window` `dragend` listener for
     a release outside the group. No `dragleave` handler.
   - `click` handler on `#edge-tabs`: first line `if (draggedPath !== null)
     return;`, then the existing badge/tile logic unchanged.
   - `keydown` handler on `#edge-tabs`: add the `Alt+ArrowUp`/`Alt+ArrowDown`
     branch beside `Backspace`/`Delete`: target `.edge-tab`, `event.altKey`, no
     `ctrlKey`/`metaKey`/`shiftKey`, `!event.repeat`, `preventDefault()`, then
     `moveTab(path, from + (key === "ArrowDown" ? 1 : -1))`. Do not add
     `ArrowLeft`/`ArrowRight`.
3. `frontend/static/css/app.css` — the reorder rules from Edge-strip folder
   tabs: `cursor: grab` on `.edge-tab[draggable="true"]`, `body.dragging
   .edge-tab { cursor: grabbing }`, `.edge-tab-wrap.drag-source { opacity: 0.5 }`,
   and the `::before`/`::after` insertion bar for `.drop-before`/`.drop-after`
   (28×2px at `top: -3px` / `bottom: -3px`; the 760px block turns it to 2×28px
   at `top: 0` with `left: -4px` / `right: -4px`). No `.drop-hover` rule for the
   group. No transition and no new token.
4. Tests — markup: each tile has `draggable="true"` and
   `aria-keyshortcuts="Alt+ArrowUp Alt+ArrowDown Backspace Delete"`; the close
   badge has no `draggable`; no drag handle element. Behaviour:
   `reorderTabs` is a pure move; a drop at the dragged slot's own index writes
   nothing; a drop before the first slot moves the tile to index 0 and a drop
   after the last moves it to the end; the save payload is `{ root, tabs }` with
   no `last_tool` and no `folders`; a failed save restores the order and sets
   the error text; `Alt+↑`/`↓` on the focused tile moves it and keeps focus; at
   the first/last tile it writes nothing; `Alt+Left`/`Right` do nothing; the
   active tile keeps `aria-current="true"` and `.is-active` after a reorder;
   a click on the tile still opens the folder.
5. Docs — this file, `docs/ui/components.md` (Edge strip folder tab,
   Drop indicators), and `docs/ui/pages.md` (renderer bullets, keyboard
   summary).

Hard rules:

- One path for the reorder: drag and keyboard both end in `moveTab(path, to)`
  and `{ root, tabs }`. Do not call `openTab`, `scan`, `closeTab`, or
  `rails.open` from it.
- `folders` is never reordered or written by a reorder; `last_tool` is never
  sent; `root` never changes.
- No write on a no-op: same slot, an end, a cancelled drag, a drop outside the
  group. Guard in `moveTab`, not only in the handlers.
- The insertion bar is a `::before`/`::after` on the neighbour slot — no added
  element, no inline style, no `.drop-hover` on the group, no custom drag image.
- The close badge is never a drag source; `draggable` is on the tile only, set
  by `renderTabs` (never in the template, never on the wrapper).
- Focus follows the tile on a keyboard move (via the existing `renderTabs`
  restore) and the tile scrolls into view; the active tile keeps
  `aria-current="true"` and the `.is-active` fill at its new position.
- No pointer-event drag implementation, no drag handle button, no touch drag,
  no `Alt+←`/`→` pair, no roving `tabindex`, no unmodified arrow-key movement.

### Narrow overlay drawer (decision 27)

This replaces the stacked narrow sidebar (the sidebar sat above the pane at
≤760px and took up to 45% of the height). Files that change, in this order:

1. `docs/ui/tokens.md` — add `--scrim` to the Color table (light
   `rgba(16, 20, 28, 0.42)`, dark `rgba(0, 0, 0, 0.55)`, use: narrow drawer
   scrim). `--shadow` is reused for the drawer edge. No other token change.
2. `frontend/templates/apps/html_render.html` — add one element inside
   `<main class="layout">` after `#rail-resizer` and before `.pane`:
   `<button type="button" id="rail-scrim" class="rail-scrim" aria-label="Close
   the sidebar" title="Close the sidebar"></button>`. No other markup change.
3. `frontend/static/css/app.css`:
   - Base rules: add `--scrim` to `:root` and both dark blocks; add
     `.rail-scrim { display: none; }` outside the media block (desktop never
     shows it).
   - In the existing `@media (max-width: 760px)` block, replace the `.layout`,
     `.sidebar`, `#rail-resizer`, and `.pane` rules with those in Responsive
     above, add `.rail-scrim` after `.sidebar`, add `align-self: stretch` to
     the existing `.edge-tabs` rule, and **keep** the `.pane-header`,
     `.pane-path`, `.pane-actions` rules plus the new `.tool-frame:focus-visible`
     rule. Keep the strip, toggle/sep, tabs, and drop-marker rules; do not keep
     the old `flex: 0 1 auto; flex-basis: 45%; min-height: 200px` sidebar rule,
     and do not add a manager-only sidebar rule: both asides are `.sidebar`.
   - The sidebar rules must come after the base `body[data-active-rail=…]`
     rules in source order, or the base `.sidebar`/`.rail` display rules win on
     narrow; the media block already sits after them.
   - Add `.rail-scrim`'s media rule after `.sidebar`; no focus-ring override —
     the shared `button:focus-visible` ring applies.
4. `frontend/static/js/rails.js` — extend the controller:
   - Config gains optional `narrow: { query, inert, scrim }`. When present, create one
     `window.matchMedia(query)` and `isNarrow()` returns its `matches`; keep
     the `inert` element (`document.querySelector(inert)`) and toggle its
     `inert` property whenever a narrow drawer is open (`active !== NONE`), and
     clear it on desktop or closed.
   - **Persistence rule:** on narrow, `apply()` never calls
     `set(storage.active, …)`; on desktop it writes when asked, as today.
     `open(name)` and toggle clicks go through the same rule, so narrow
     interactions are always transient.
   - `init()`: resolve `stored`/`resolved` as today; if `isNarrow()` and
     `stored` is a valid rail name, `apply(NONE, false)` (no write); otherwise
     `apply(resolved, false)` then `set(storage.active, resolved)` (today's
     repair/first-visit write, also on narrow: first visit opens `manager` and
     stores it). Wire toggles unchanged (they call `open`). Register one
     `change` listener on the media query:
     - `event.matches` (entering narrow): capture `document.activeElement`
       before `apply(NONE, false)`; if it was inside a rail panel or the scrim
       (`narrow.scrim`), focus the first rail's toggle (`#manager-toggle`).
     - leaving narrow: read and resolve the stored value, `apply(value, false)`
       (no write), clear `inert`, move no focus.
   - Returns `{ init, open, active, isNarrow }`. Apps without `narrow` keep
     today's behaviour exactly (`isNarrow()` returns false; no listener; no
     `inert`).
5. `frontend/static/js/apps/html-render/index.js`:
   - `createRails` config gains
     `narrow: { query: NARROW_QUERY, inert: ".pane", scrim: "#rail-scrim" }` with
     `NARROW_QUERY = "(max-width: 760px)"` as a named constant beside the other
     module constants. This is the one JS copy of the breakpoint; it must stay
     equal to the CSS block's `max-width`.
   - `selectTool(rel, options)`: only user selections (`options.persist !==
     false`) auto-dismiss. The `restore()` call passes `{ persist: false }` and
     must never close the drawer or move focus. `renderRail` in `ui.js` keeps
     focus on the focused `.tool-row[data-rel]` across its rebuild (the same
     pattern as `renderTabs`), so a failed probe leaves focus on the row rather
     than on `<body>`.
     - Already selected (`state.selected === rel && state.toolUrl`): if
       `rails.isNarrow()`, `rails.open("none")`, then
       `el("tool-frame").focus()`, and return.
     - Otherwise probe first; on success, after `set({ toolUrl })`, if
       `rails.isNarrow()` `rails.open("none")` and `el("tool-frame").focus()`.
       On probe failure keep the drawer open and focus unchanged. Stale branches
       return without touching the drawer or focus.
   - `#edge-tabs` click handler: on narrow, first guard all tile clicks — ignore
     `event.detail > SINGLE_CLICK_DETAIL`, and for `detail === 1` ignore a click
     within `NARROW_TAP_GUARD_MS` (350ms) of the previous accepted tile click
     (`Date.now() - narrowTileTapAt < NARROW_TAP_GUARD_MS`), recording the new
     timestamp. That stops a double-tap/double-click from closing and then
     reopening (or opening and then closing) the drawer when `detail` stays 1
     on touch. Then: if `rails.isNarrow()` and `path === state.root` and the
     active rail is `files`, `rails.open("none")`, clear `tileTogglePath`,
     return. Otherwise keep today's inactive-tile open, no-op + double-click
     arming. In the `dblclick` handler, return early when `rails.isNarrow()`.
   - Add a `#rail-scrim` click handler: when the active rail is not `none`,
     `rails.open("none")` and `el("manager-toggle").focus()`.
   - `frontend/static/js/shell.js` account menu: its document `keydown` listener
     runs before the page module's and closes the menu on `Escape`; make it call
     `event.preventDefault()` when the menu was open, so the page's
     `defaultPrevented` guard sees the press as consumed and leaves the drawer
     open. (`docs/ui/components.md` user menu already closes on Escape.)
   - Escape consumption: the edit-form `keydown` handler and the filter
     `keydown` Escape-clear path must call `event.preventDefault()` **and**
     `event.stopPropagation()` so a consumed press never reaches the document.
   - `document` keydown: add a narrow-drawer `Escape` branch. Ignore when
     `rails.isNarrow()` is false, when the active rail is `none`, when
     `event.defaultPrevented`, when a tile drag is active
     (`draggedTabPath !== null`), when `document.querySelector("dialog[open]")`
     exists (command palette), or when the shell account menu is open. Only
     then `preventDefault()`, `rails.open("none")`, and
     `el("manager-toggle").focus()`.
6. `frontend/static/js/apps/html-render/state.js` — no change. The narrow drawer
   is the same `data-active-rail` state; nothing new in the store.
7. Backend — no change. No API, settings, or data shape change.

Tests (markup + manual browser, per `testing/test-plan.md`):
- Markup: `#rail-scrim` is a `button` named `Close the sidebar`; no inline
  script/style; the template still ships both asides and `#rail-resizer`.
- Rails controller (manual, since `tests/js` only covers calculator engines):
  narrow boot with a stored valid value applies `none` and leaves
  `webtools:active-rail` unchanged (note `init()` still writes
  `webtools:rail-width`); first visit (no/invalid stored value) applies and
  stores `manager`; entering narrow applies `none`; leaving narrow applies the
  stored value; on narrow, opening, toggling, and scrim/Escape/tile/file-pick
  closes never write `webtools:active-rail`; desktop ≥761px behavior unchanged
  (toggle still writes, as today).
- Narrow browser flows at 360×640 and 760×800: with a drawer open the pane keeps
  the full strip-to-bottom height and carries `inert`; manager and files drawers
  both show the scrim; choosing a file closes the drawer only after the probe
  succeeds and focuses `#tool-frame`; a failed probe leaves the drawer open and
  focus on the row; a reload with `last_tool` (restore) opens the drawer closed
  on a returning visit and never pulls focus; scrim click / `Escape` / manager
  toggle close and return focus to the toggle; `Escape` in the command palette
  or account menu does not close the drawer; a double tap on the active tile
  does not reopen the drawer; the edit form's `Escape` cancels the edit and the
  filter's `Escape` clears text, both leaving the drawer open; `Escape` with a
  drawer open while focus is in the add form closes the drawer and keeps the
  draft; resizing narrow → wide restores the stored rail and clears `inert`;
  resizing wide → narrow closes the drawer and moves focus from the drawer or
  scrim to the toggle; pane header still wraps at narrow.

Rules that are easy to miss:

- Only `rails.js` writes `data-active-rail`; the app never sets it directly and
  never reads `window.innerWidth` itself. One query, passed in config.
- On narrow, storage is never written by `apply()`; only `init()`'s
  first-visit/invalid repair writes `manager`. On desktop, `apply()` writes as
  today. Do not add a `{ persist }` option to `open()`.
- The `restore()`-time `selectTool` (`options.persist === false`) is not a user
  choice: no drawer close, no focus move.
- The scrim and `Escape` close the drawer only; they never write the key on
  narrow and never touch the pane.
- The drawer rules are not a second sidebar system: the same two `.sidebar`
  elements, the same `display: none` closed state, the same internals. The
  shared sidebar header close button (decision 28) is the one close control
  inside a sidebar on every width; do not add a second close button to the
  drawer, a backdrop element per rail, or a class on `<body>`.
- `#rail-scrim` sits after `#rail-resizer` in the template and is hidden by CSS
  on desktop; it is never `display: block` without `data-active-rail` on
  `manager`/`files`.
- The first paint on narrow must show no drawer (`.sidebar { display: none }`
  in the media block), before JS runs. The toggle's pre-JS `aria-expanded="true"`
  is the desktop default and is reconciled by `rails.init()`; accepted one-frame
  mismatch on narrow, where no drawer is painted.

### Shared sidebar header (decision 28)

Adds one shared header (title + close button) to the top of both asides. Files
that change, in this order:

1. `docs/ui/tokens.md` — no change. The header uses `--text`, `--text-muted`,
   `--row-hover`, `--focus-ring`, `--text-base`, `--text-sm`, `--space-2`.
2. `frontend/templates/apps/html_render.html`:
   - `#folder-manager`: insert
     `<header class="sidebar-header">` with
     `<h2 class="sidebar-title">Folder manager</h2>` and the `.sidebar-close`
     button (`aria-label` and `title` `Close the folder manager`, two-path X
     SVG, 14px `.folder-icon`, `aria-hidden="true" focusable="false"`) as the
     first child, before `<form class="folder-add">`. Change the saved-list
     heading to `<h3 class="rail-heading">Saved folders</h3>`.
   - `#tool-rail`: insert the same header first, with
     `<h2 id="rail-heading" class="sidebar-title">Files</h2>` (keep the id) and
     a `.sidebar-close` named `Close the file list`. Replace the
     `.rail-heading-row` block with
     `<div class="rail-sort-row">` holding the same sr-only label and select.
     Keep `#tool-list` `aria-labelledby="rail-heading"`.
   - Keep both asides' `aria-label` unchanged.
3. `frontend/static/css/app.css`:
   - Add `.sidebar-header` and `.sidebar-title` (Sidebar header above) after
     `.sidebar`.
   - Add `.sidebar-close` to the shared icon-action selector list
     (`.folder-edit, .folder-remove, .folder-reload`); its hover rule joins
     that list too. Do not add `:disabled` or dim rules — the close is never
     disabled.
   - Delete `.rail-heading-row` and `.rail-heading-row .rail-heading`. Keep
     `.rail-heading` for the manager's `Saved folders` heading.
   - Add `.rail-sort-row { display: flex; justify-content: flex-end; }` beside
     `.rail-filter-row`. Keep `.sort-select` and its `max-width: 50%`.
4. `frontend/static/js/rails.js`:
   - The rail config gains `close` (a selector, resolved within that rail's
     panel: `panel.querySelector(rail.close)`). Bind the close handler
     separately from the toggle bindings, so a rail with `toggle: null` still
     binds its close button: when a close element exists,
     `close.addEventListener("click", () => { apply(NONE, true); focusFirstToggle(); })`.
     `apply` already skips the storage write on narrow and sets the toggle's
     `aria-expanded`/title; `focusFirstToggle()` focuses `#manager-toggle`.
   - Do not change `open()`, the toggle wiring, or the narrow scrim/Escape
     behaviour. A rail entry with `toggle: null` still binds its close button.
5. `frontend/static/js/apps/html-render/index.js`:
   - Add `close: ".sidebar-close"` to both rail entries in the `createRails`
     config. No other change: the `#rail-scrim` click handler and the narrow
     `Escape` handler stay as they are.
6. `frontend/static/js/apps/html-render/ui.js`:
   - `renderRail` sets `#rail-heading` to the open workspace's name instead of
     the count: `heading.textContent = current.root ? tabLabel(current, current.root) : "Files";`
     (`tabLabel` is already in `ui.js`: the folder's nickname, else
     `baseName(path)`). Delete the `Files (n)` / `Files (n+)` branches; the
     `rail-footer` truncation message stays. No code references
     `.rail-heading-row`.
7. Backend — no change.

Tests (`tests/test_pages.py` markup assertions; behaviour is browser-only, see
`testing/test-plan.md`):
- Both asides contain one `header.sidebar-header` as their first child with an
  `h2.sidebar-title`; the manager title is `Folder manager`; the file rail title
  is `h2#rail-heading` with `Files` at first paint (the pre-JS fallback); the
  manager saved heading is an `h3`.
- Browser check: with a folder open the file rail title shows that workspace's
  nickname (or path base when unnamed), and follows folder switches, renames,
  and path edits; with no folder open it reads `Files`.
- Each header holds one `button.sidebar-close` with `type="button"`, an SVG,
  and `aria-label`/`title` `Close the folder manager` / `Close the file list`;
  neither close button has `aria-expanded`.
- The file rail has no `.rail-heading-row`; the sort select sits inside
  `.rail-sort-row`; update `test_file_list_has_a_reload_control`, whose slice
  currently ends at `class="rail-heading-row"`, to end at
  `class="rail-sort-row"`.
- The shared stylesheet has one `.sidebar-header` rule; `.sidebar-close` is in
  the shared icon-action selector; `.rail-heading-row` is gone.

Rules that are easy to miss:

- One header component: both asides use the same classes and the same 24px
  icon-action box. Do not style `.folder-manager .sidebar-header` or
  `.rail .sidebar-header`.
- Close is `none` from either rail, never `manager` from the file rail: the
  strip toggle is the only control that swaps rails. On narrow, close never
  writes `webtools:active-rail`.
- Focus after close is `#manager-toggle` in every case (desktop and narrow):
  the clicked button is hidden with its aside, so leaving focus there would drop
  it to `<body>`.
- Keep `id="rail-heading"` on the file title; `#tool-list` names itself from it
  and `renderRail` writes the workspace name into it. Derive the name with
  `tabLabel(current, current.root)` so the title and the edge tile always read
  the same label and update together (rename, path edit, folder switch,
  restore); do not read `folders` a second way. No count suffix in the title.
  Do not use the title as the aside's accessible name.
- The template ships `Files` as the file title (the no-workspace fallback, and
  the pre-JS first paint); `renderRail` replaces it with the workspace name on
  the first render.
- The icon is two paths (`M4.5 4.5l7 7`, `M11.5 4.5l-7 7`) in the same
  16×16 viewBox and `.folder-icon` stroke as the edge-tab close badge; it is
  `aria-hidden` because the button's name carries the meaning. Do not add a
  text `Close` label.

## Avoid

- No state where both sidebars are visible. No `grid-template-columns` list that
  carries a second width variable at any breakpoint.
- No second width token, no second resizer element, and no second width key:
  `--rail-w`, `#rail-resizer`, and `webtools:rail-width` are the only ones.
- No per-sidebar split of the 760px rules: both asides are `.sidebar` and take
  the same drawer rules.
- No sidebar stacked above the pane at ≤760px: the drawer overlays the pane and
  the pane keeps the full height.
- No second storage key for rail visibility, and no read of the legacy pair after
  the migration has run.
- No file-list toggle in the edge strip and no `#rail-toggle`; the file rail is
  opened by choosing a folder (tile, row, Add, `/`). No no-op manager toggle:
  pressing it while the manager is open closes it (`none`), and while the file
  rail is open it swaps to the manager.
- No breakpoint-dependent default for the desktop layout: the stored choice and
  the `manager` default are one value above 760px. One `matchMedia` query for
  the narrow drawer lives in `rails.js`; no other width listener and no second
  storage key. The narrow boot close is not a stored value.
- No popover, dialog, or context menu for editing. One interaction model only.
- No new colour, radius, shadow, or spacing token; no accent on `Add`.
- No `maxlength` on the nickname inputs, and no silent truncation.
- No `innerHTML`, no inline `style`, no inline `<script>`.
- No confirmation dialogs for delete or for cancelling an edit.
- No focus trap and no automatic row reordering on edit or on select. No
  dragging of the saved folder list: `folders` keeps its own order, and only the
  edge tiles reorder (decisions 24 and 25).
- Do not make the manager row a static text block or nest the pencil/trash
  inside the row's open button. The row's name/path box is the button; the two
  actions are siblings. The pencil and trash never open the folder.
- No collapse control inside a rail other than the shared header close button:
  the edge strip stays the one reopen control, and neither sidebar gets a second
  close button or a footer collapse button.
- No per-sidebar header, title, or close-button rule: one `.sidebar-header`,
  one `.sidebar-title`, one `.sidebar-close`, shared by both asides. No header
  rule on `.folder-manager` or `.rail`; no close button with
  `aria-expanded`; no title-only header without the close.
- No `.rail-heading-row` (title + sort on one line): the title is in the header
  and the sort select sits in `.rail-sort-row` right-aligned.
- Do not put a folder selector, `#folder-select`, `#folder-picker-path`, a
  `Folder` label, or any other folder-changing control in the file rail. The
  rail holds the filter with its reload button, the sort, and the files; the
  folder is chosen from the manager rows or the edge tiles.
- No second `Reload` text label. The pane header's reloads the iframe; the rail's
  is the icon at the right of the filter row, named `Reload the file list`.
- No re-scan, filter clear, or rail close on a click of the active tile while
  the file rail is already shown: it is a no-op. A tile never toggles or closes
  the rail.
- A failed folder open must not switch the rail; the manager stays open for a
  row open, and the file rail stays as it was for a tile open.
- Do not reset the filter, the sort, or the keyboard cursor on reload, and do not
  write settings from it: it is a re-read, not a `scan()`.
- No spinner, no rotation, no new dim value: the reload's unavailable look is the
  existing `button:disabled` 0.5 opacity.
- No horizontal open-folder tab strip in the pane: no `#folder-tabs`, no
  `nav.folder-tabs`, no `.folder-tab*` class, no row above `#pane-header`. The
  edge tiles are the one rendering of the open folders.
- No `role="tablist"`, `role="tab"`, `aria-selected`, or `aria-controls` on the
  tile group; no roving `tabindex` and no unmodified arrow-key movement inside
  it (only the `Alt+↑`/`↓` reorder pair).
- No single-key shortcut that cycles tabs, and no `Ctrl+Tab`/`Ctrl+W`. The only
  single-key shortcut stays `Backspace`/`Delete` on a focused tile to close that
  entry; it ignores key repeat, requires no modifier, and calls
  `preventDefault()`. Do not bind `Delete` alone.
- No pinning, no sorting of tabs, and no per-tab last file. The order is the
  user's `tabs` order: opening appends, a tile drag or `Alt+↑`/`↓` moves one
  entry, and nothing reorders the list on its own (no name sort, no
  most-recent move). `last_tool` stays one global value.
- Do not put an `active_tab` field beside `root` in the settings; `root` is the
  active entry.
- Do not let closing a tab touch `folders`, and do not add a confirmation
  dialog for closing one.
- Do not add an error mark, dim state, or disabled state to a tile whose folder
  fails to scan; the status line reports and the tile stays as it was.
- Do not rebuild the group on every state change, and do not wrap the tiles to a
  second column or row.
- No new column, grid track, or width token for the open-folder tabs: they live
  inside the one edge strip at `--handle-w` (56px). Do not grow the strip past
  56px for a scrollbar, a badge, or a ring.
- No edit control, drag handle button, or pin on an edge tile, and no close
  button that is always visible on every tile: the tile activates, the tile
  itself is the drag source, and the 16px close badge shows only on the slot's
  hover or focus.
- Do not hide the close badge with `display: none`, `visibility: hidden`, or the
  `hidden` attribute, and do not remove it from the tab order: it is revealed by
  `opacity` and `pointer-events` so `Tab` can reach it.
- No second `state` list, render key, or settings field for the edge tabs — they
  render `state.tabs`, and one `renderTabs` builds them.
- No edge tile whose only name is its letter or icon, no `aria-current="false"`,
  and no `<nav>` landmark named `Open folders`; the group is a `role="group"`.
- No roving `tabindex` or unmodified arrow-key movement on the edge tiles;
  native buttons in `tabs` order, tile then close badge. The only arrow-key
  binding is `Alt+↑`/`↓` to move the focused tile (decision 25).
- No pointer-event drag implementation, no touch drag, no custom drag image, no
  drag handle, no `.drop-hover` outline on the tile group, and no drag that
  starts from the close badge: the tile is `draggable="true"`, the browser's
  native drag runs, and `.drop-before`/`.drop-after` on the neighbour slot is the
  only marker.
- No `Alt+←`/`→` reorder pair, and no write on a no-op: a drop on the dragged
  tile itself, a move at an end, a cancelled drag, and a drop outside the group
  write nothing, change nothing, and show no message.
- A reorder must not touch `folders`, `root`, `last_tool`, the listing, the
  filter, the selection, or the rail, and must not call `openTab` or `scan`. Do
  not move `aria-current` to a neighbour: the active tile's marker follows its
  path, not its index, and a failed write restores the previous order and
  reports `Could not save the tab order. Try again.` in the status line.
- No closed state, delete style, or danger colour on the close badge: closing a
  tab is not destructive, and the tile stays clickable.
- No free-text icon name, uploaded image, or icon store: only the thirty-two
  allowlisted ids, per saved folder, or the letter default.
- No icon field in the add form, no icon on the manager row, and no icon for a
  tile whose folder is no longer saved.
- No native `<select>`, popup, dialog, or listbox for the icon picker, and no
  button grid with roving `tabindex`: one `role="radiogroup"` of native radios
  under `label.icon-option`, one tab stop, browser arrow keys.
- No visible option name under or beside a tile, and no picker whose only name
  is a glyph: the name is the `sr-only` text inside the label and the `title`.
- No edge tile without a 28×28 box and no picker tile without a 24×24 box, no
  picker without `max-height: 90px` and `overflow-x: hidden`, and no horizontal
  scroll at any width.
- No `--accent-soft` fill, border, or ring as the checked marker: the checked
  tile is the solid `--accent` fill with `--accent-fg`, and the hover step on an
  unchecked tile stays `--row-hover` + `--text`.
- No cached letter or icon on the tile itself; both are derived from `folders`
  on every rebuild.
- No `--row-selected` tint or 2px `--accent` bar on an active edge tile: that
  pair is the manager row's current marker. The active workspace is a solid
  `--accent` fill with `--accent-fg` text and glyph, and the manager list keeps
  its tint and bar unchanged.
- No hover state that equals the active fill: hover stays `--row-hover` +
  `--text`, on the tile and on the close badge. No ring, bar, or tint as a
  second active cue beside the fill.
- No focus styling that fills the control or swaps its colours: focus is only
  the shared `--focus-ring` outline with 2px offset, on active and inactive
  controls alike; the close badge adds only a 4px `--surface` halo under the
  outline so the ring never sits on the accent fill. No scroll container removes
  its ring padding or `scroll-padding`.
