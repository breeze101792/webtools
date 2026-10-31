# UI — pages, shell, and states

Tokens: `docs/ui/tokens.md`. Component markup: `docs/ui/components.md`.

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
  empty and shows errors in `--danger`.
- The palette is a `<dialog>` in the document flow of every page. On
  unauthenticated pages it stays closed and the palette buttons are absent.

## `/` — home

```
┌──────────────────────────────────────────────────────────────┐
│ webtools                        [Ctrl K] [shaowu ▾]          │
├──────────────────────────────────────────────────────────────┤
│ APPS                                                         │
│ ┌──────────────────────────┐ ┌──────────────────────────┐    │
│ │ [icon] HTML Renderer  1  │ │ [icon] Scratchpad     2  │    │
│ │ List files, open one.    │ │ One autosaving note.     │    │
│ └──────────────────────────┘ └──────────────────────────┘    │
├──────────────────────────────────────────────────────────────┤
│ ● ok · v0.2.0 · 3 apps       1–9 open an app · Ctrl+K jumps   │
└──────────────────────────────────────────────────────────────┘
```

- Grid: `repeat(auto-fill, minmax(260px, 1fr))`, gap 12px.
- Card: icon, name, description, and a number badge for the first nine apps.
  Hover lifts the card 1px and adds a shadow. Reduced motion removes the lift.
- Pressing `1`–`9` outside an input opens that card. The digit is the badge.
- Footer: health line on the left (`ok`, `degraded`, `unreachable`), hint on the
  right.
- With one app the grid still renders one card; with twenty it wraps. There is
  no empty state in practice: an empty registry is a code error, and the page
  renders the header and footer only.

## Command palette

- Opens with `Ctrl`/`Cmd`+`K` or the header button. Only on signed-in pages.
- First open fetches `/api/apps` and caches it for the page lifetime.
- Filters by name or description, case-insensitive.
- `↑`/`↓` move, `Enter` opens, `Esc` closes (native dialog).
- Empty result: "No apps match."
- The dialog has a backdrop. It is not reachable when signed out.

## `/settings`

- Portal card: one text input for the top-bar title, 1–40 characters, and a
  Save title button. Saving updates the top bar and page title immediately.
- Data card: export and import buttons, one sentence about backups.
- About card: version, app count, data directory.
- Export downloads `webtools-settings.json`. Import reads a file, validates
  client-side JSON, and posts it; the server validates the version and slugs.
- Result appears in the status line.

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
| `1`–`9` | home | open the nth app |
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

## Accessibility

- One `h1` per page; app names in the header, section headings below.
- Landmarks: `header`, `main`, `aside`, `footer`, `nav`.
- Focus ring: 2px `--focus-ring` with 2px offset on every interactive element.
- Palette inputs and lists carry labels; file list is a `listbox` with roving
  `tabindex`.
- `prefers-reduced-motion` disables the card lift.
