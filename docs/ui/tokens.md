# Design tokens

The complete set. Light values on `:root`, dark overrides in
`prefers-color-scheme: dark`. `color-scheme: light dark` is set so form controls
follow the theme.

## Themes

Three modes: `light`, `dark`, and `auto`.

- `theme.js` runs in `<head>` before the stylesheet and sets
  `<html data-theme="light|dark|auto">` from `localStorage["webtools:theme"]`,
  defaulting to `auto`. This prevents a flash of the wrong theme.
- `auto` follows `prefers-color-scheme` through a media query that excludes an
  explicit `light` choice.
- An explicit choice overrides the system in both directions.
- `color-scheme` is set per mode so form controls and scrollbars match.
- The choice is stored per browser, not in `data/settings.json`.

## Color

| Token | Light | Dark | Use |
| --- | --- | --- | --- |
| `--bg` | `#f4f5f7` | `#101216` | page |
| `--surface` | `#ffffff` | `#171a1f` | bars, cards, rail |
| `--surface-2` | `#fafbfc` | `#1c2027` | kbd, inset areas |
| `--border` | `#e1e5ea` | `#272c34` | hairlines |
| `--border-strong` | `#cbd2da` | `#39404b` | kbd border, separators |
| `--text` | `#14161a` | `#e6e8ec` | body |
| `--text-muted` | `#5b6470` | `#98a1ae` | secondary, paths |
| `--accent` | `#2563eb` | `#7aa2ff` | primary, links, focus, active edge tile |
| `--accent-fg` | `#ffffff` | `#0d1220` | text on accent: primary button, active edge tile |
| `--accent-soft` | `#e8efff` | `#1d2a44` | selected palette row |
| `--danger` | `#c0362c` | `#ff7a6e` | errors, destructive |
| `--success` | `#1f7a4d` | `#6fd39a` | health ok |
| `--row-hover` | `#eef1f5` | `#20252c` | hover rows |
| `--row-selected` | `#e4ecfd` | `#25304a` | selected rows |
| `--focus-ring` | `#2563eb66` | `#7aa2ff80` | focus outline |
| `--shadow` | `0 10px 30px rgba(16,20,28,.10)` | `0 14px 40px rgba(0,0,0,.45)` | cards, palette, narrow drawer edge |
| `--scrim` | `rgba(16,20,28,.42)` | `rgba(0,0,0,.55)` | narrow drawer scrim behind `#rail-scrim` |

## Space, radius, type, layout

| Token | Value |
| --- | --- |
| `--space-1..4` | `4px` `8px` `12px` `16px` |
| `--radius-sm` / `--radius-md` | `6px` / `10px` |
| `--font-ui` | `system-ui, -apple-system, "Segoe UI", Roboto, sans-serif` |
| `--font-mono` | `ui-monospace, "SF Mono", "Cascadia Code", monospace` |
| `--text-sm` / `--text-base` | `12.5px` / `14px` |
| `--weight-medium` | `550` |
| `--bar-h` | `52px` |
| `--rail-w` | `280px` — one sidebar width for both asides; min `180px`, max `520px` (the resizer sets it) |
| `--rail-grip` | `6px` |
| `--handle-w` | `56px` — the HTML Render edge strip: one 24px manager toggle, a separator, and the open-folder tiles, each a 36×28 slot (28px tile plus an 8px close-badge overhang) |

## Rules

- Mono for paths, file names, code, keys, and numeric facts.
- `--danger` and `--success` text meet 4.5:1 on `--surface`.
- Focus is always visible: `outline: 2px solid var(--focus-ring); outline-offset: 2px`.
  The ring is drawn outside the control on the surrounding surface; no filled
  state paints under it.
- `--accent-fg` on `--accent` meets 4.5:1 in both themes (5.2:1 light, 7.5:1
  dark). It is the text and glyph colour of every `--accent` fill.
- The active edge-strip tile is the one non-primary use of `--accent` as a
  fill: solid `--accent` with an `--accent-fg` letter or glyph, in every rail
  state. The icon picker's checked tile in the folder edit form takes the same
  fill, because it previews the tile it makes; no other control is filled with
  `--accent` except a primary button. The manager row's current marker stays
  `--row-selected` plus a 2px `--accent` bar, so the two never read as the same
  state; the row's open button hovers to `--row-hover` only, never the fill.
- The edge tile's close badge is a `--surface` disc with a 1px `--border` and a
  `--text-muted` glyph (`--row-hover` + `--text` on hover). Its focus ring sits
  on a 4px `--surface` halo so the ring is never painted on the `--accent` fill.
  There is no horizontal open-folder tab strip.
- The empty pane uses `--bg`; there is no separate pane colour.
- Buttons are 28–32px tall, 6px radius, 1px border; only the primary action uses
  `--accent` as a button fill (the active workspace fill above is the one other
  filled state).
- Motion is limited to a 1px card lift; reduced motion disables it.
- The iframe is unstyled by the portal.
