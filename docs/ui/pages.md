# UI — pages and states

Portal shell plus one app page. One CSS grid, no framework, no build step.
Tokens live in `docs/ui/tokens.md`.

## `/` — home

```
┌──────────────────────────────────────────────┐
│ webtools                        shaowu [Log out] │
├──────────────────────────────────────────────┤
│ APPS                                         │
│ ┌────────────────┐ ┌────────────────┐        │
│ │ HTML Renderer  │ │ (next app)     │        │
│ │ List the .html │ │                │        │
│ │ files …        │ │                │        │
│ └────────────────┘ └────────────────┘        │
└──────────────────────────────────────────────┘
```

- App grid: `repeat(auto-fill, minmax(240px, 1fr))`, one card per registry entry.
- A card shows the app name and one-sentence description and links to
  `/apps/<slug>`.
- Cards are the only interactive element. Hover changes the border to `--accent`.
- Empty registry (impossible today, but defined): "No apps installed." in
  `--text-muted`.
- States: signed out → `/login`; unconfigured → `/setup`; no loading state, the
  page is server-rendered.

## `/apps/html-render` — HTML Renderer

```
┌──────────────────────────────────────────────────────────────┐
│ ←  HTML Renderer  [ /home/shaowu/tools   ] [Scan]   [Log out]│
├────────────────┬─────────────────────────────────────────────┤
│ [filter…]      │ adc/scope.html [Full screen] [Copy] [New tab] │
│ Files (12)     ├─────────────────────────────────────────────┤
│  adc/scope.html│                                             │
│  uart.html     │       selected tool in a sandboxed iframe   │
│  …             │                                             │
└────────────────┴─────────────────────────────────────────────┘
```

- **Bar**: back link to `/`, app name, logout.
- **Edge strip**: a 28 px vertical bar on the far left, always visible, showing a
  document icon (inline SVG, `aria-hidden`). Clicking it hides or shows the whole
  rail so the pane gets the full width; state persists in `localStorage`.
  `aria-expanded`, `aria-label`, and the tooltip follow the state, and the icon
  dims while the rail is hidden. On narrow windows the strip becomes a 28 px
  horizontal bar above the rail.
- **Full screen**: puts the pane into the browser's full screen so the tool
  fills the display; the label becomes `Exit full screen`. `New tab` opens the
  tool without portal chrome; `Reload` re-runs it.
- **Rail form**: path input plus `Add`. Submitting scans the folder, makes it
  the active root, and saves it to the folder list. A datalist offers allowed
  roots.
- **Rail list**: below the folders, filter input (`aria-label="Filter files"`),
  heading `Files (n)`, then the list, filling the rest of the rail. `n` shows `2000+` when `truncated` is true. Each row reads
  `name.html (dir/sub)` in mono: the file name in `--text`, the parent path in
  `--text-muted`. Root-level files show only the name. Long rows ellipsise at the
  end, so the name survives.
- **Saved folders**: section directly under the path input, `Folders` heading,
  most recent first. Each row shows `…/last/two` in mono with the full path in its tooltip;
  the active folder is highlighted. Clicking a row scans that folder. The `×`
  removes it from the list without unloading the current files.
- **Resizer**: a 6px handle between rail and pane. Drag to set the width
  (180–520 px); `←`/`→` adjust it by 16 px when focused. Width persists in
  `localStorage`. Hidden on narrow windows and while the rail is hidden.
- **Pane header**: full relative path (wraps, never ellipsised), Copy path, Open
  in new tab, Reload. Hidden while nothing is selected.
- **Pane**: the iframe fills the rest; with nothing selected the pane is empty.

### Keyboard

The rail is a `listbox` with roving `tabindex`.

| Key | Action |
| --- | --- |
| `↑` / `↓` | move the active row |
| `Home` / `End` | first / last row |
| `Enter` / `Space` | open the active row |
| `/` | focus the filter from anywhere outside an input |
| `Escape` | clear the filter |

Focus is always visible (`2px` ring). The selected row carries
`aria-selected="true"`.

### States

| State | What the user sees |
| --- | --- |
| First load, no folder | Rail: "Enter a folder above to list its HTML files." Pane: blank. |
| Restore in progress | Bar input disabled, rail shows `SKELETON_ROWS` skeleton rows. |
| Restore, tool still exists | Tool loads automatically; row highlighted. |
| Restore, file gone | Folder scans, no selection, notice "Last file is gone. Pick another." `last_tool` is cleared. |
| Restore, folder gone | Notice "Saved folder is unavailable." Rail empty, settings root cleared. |
| Scanning | `Scan` disabled, rail skeletons. |
| Scan ok | Rows and count update; a still-listed selection stays open. |
| Scan ok, no HTML | Rail: "No .html files in this folder." |
| Scan error | Inline error under the bar (`role="status"`); the previous listing stays. |
| No filter match | Rail: "No files match \"foo\"." |
| Tool selected | Row highlighted, iframe `src` set; the pane shows the file. |
| Tool preflight fails | Status line: "Could not load <rel>: <reason>". The pane stays blank. |
| Session expired | `api.js` sees 401 → `/login`. |
| Long paths | Middle truncation in the rail; the pane header wraps. |

### Edge cases

- Trailing slashes normalised; `~` expanded server-side.
- Symlinks followed only when the resolved target stays inside the scanned
  folder; a symlink that leaves it is not listed.
- More than `MAX_TOOL_ENTRIES` files: listing stops at the cap with
  "Showing the first 2000 files."
- Selecting the already-open tool does nothing; `Reload` re-runs it.
- The filter is client-side and case-insensitive.
- The tool iframe has a `title` equal to its relative path.
- `data-app-slug` on `<body>` marks which app owns the page.

## `/setup` — first run

Shown only while `users.json` has no user. Any other page redirects here.

- Centered card: app name, username, password, confirm password, submit.
- Inline hint: "At least 8 characters". `autocomplete="username"` and
  `"new-password"`.
- Submit → `POST /api/auth/setup`, then redirect to `/`.
- Errors inline: password too short, mismatch, empty username, already
  configured. The password field keeps focus.

## `/login`

- Centered card: username, password, submit.
- `autocomplete="username"` and `"current-password"`.
- `POST /api/auth/login` → redirect to `/`.
- Error: inline `--danger` text "Wrong username or password". Inputs keep their
  values and the password field keeps focus.
