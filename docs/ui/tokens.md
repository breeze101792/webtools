# Design tokens

The complete set. Nothing else is needed to build the portal.

## Color — light (`:root`)

| Token | Value | Use |
| --- | --- | --- |
| `--bg` | `#f6f7f9` | page background |
| `--surface` | `#ffffff` | cards, rail, bar |
| `--border` | `#dfe3e8` | hairlines |
| `--text` | `#16181d` | body |
| `--text-muted` | `#5f6773` | counts, hints |
| `--accent` | `#2f6feb` | primary button, focus, selection text |
| `--accent-fg` | `#ffffff` | text on accent |
| `--danger` | `#c0362c` | errors, error text |
| `--row-hover` | `#eef1f5` | rail row hover |
| `--row-selected` | `#e3ecfd` | rail row selected |
| `--focus-ring` | `#2f6feb66` | 2px focus ring |

## Color — dark (`@media (prefers-color-scheme: dark)`)

| Token | Value |
| --- | --- |
| `--bg` | `#14161a` |
| `--surface` | `#1b1e24` |
| `--border` | `#2c313a` |
| `--text` | `#e6e8ec` |
| `--text-muted` | `#98a1ae` |
| `--accent` | `#6c9bff` |
| `--accent-fg` | `#0f1420` |
| `--danger` | `#ff7a6e` |
| `--row-hover` | `#22262e` |
| `--row-selected` | `#26324a` |
| `--focus-ring` | `#6c9bff80` |

Set `color-scheme: light dark` on `:root` so form controls follow the theme.

## Space, radius, type, layout

| Token | Value |
| --- | --- |
| `--space-1` … `--space-4` | `4px` `8px` `12px` `16px` |
| `--radius-sm` / `--radius-md` | `6px` / `10px` |
| `--font-ui` | `system-ui, -apple-system, "Segoe UI", Roboto, sans-serif` |
| `--font-mono` | `ui-monospace, "SF Mono", "Cascadia Code", monospace` |
| `--text-sm` / `--text-base` | `13px` / `15px` |
| `--weight-medium` | `550` |
| `--rail-w` | `280px` |
| `--rail-grip` | `6px` |
| `--handle-w` | `28px` |
| `--bar-h` | `56px` |

## Rules

- Paths and filenames render in `--font-mono`.
- `--danger` text sits on `--surface` at ≥ 4.5:1 in both themes.
- The empty pane uses the page background. Tools get no portal styling; an
  unstyled tool renders its own white or dark canvas.
- Focus is always visible: `outline: 2px solid var(--focus-ring); outline-offset: 2px`.
- Truncation is middle truncation keeping the basename; full relative path in
  the pane header, never behind `title` alone.
