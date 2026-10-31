# Components

Every component is a class or a small class set in `app.css`. No inline styles.
Icons are inline SVG, `aria-hidden="true"`, `currentColor` stroke.

## Bar

```html
<header class="bar">
  <h1 class="brand">webtools</h1>
  <span class="grow"></span>
  <nav class="bar-nav" aria-label="Portal">…</nav>
</header>
```

`52px` tall, `--surface`, hairline bottom border. `.grow` is `flex: 1 1 auto`.

## Brand group

```html
<span class="brand-group">
  <img class="brand-icon" src="…" alt="" width="18" height="18">
  <h1 class="brand">App name</h1>
</span>
```

## Back link

```html
<a class="back-link" href="/" aria-label="Back to all apps">←</a>
```

28 × 28, 1px border, 6px radius.

## Button

```html
<button class="ghost">Reload</button>
<button class="primary">Save</button>
```

Base `button` is the neutral variant. `.ghost` is the toolbar variant used in
headers and rows. `.primary` is accent-filled and reserved for the single main
action on a card or page. Disabled buttons drop to 50% opacity.

## Keycap

```html
<kbd>Ctrl</kbd><kbd>K</kbd>
```

Mono, 11px, inset surface, 2px bottom border. Used in the palette button and the
home card badges (`.app-kbd`).

## App card

```html
<a class="app-card" href="/apps/scratchpad" data-index="2">
  <span class="app-card-head">
    <img class="app-icon" src="…" alt="" width="20" height="20">
    <span class="app-name">Scratchpad</span>
    <kbd class="app-kbd">2</kbd>
  </span>
  <span class="app-desc">One autosaving note.</span>
</a>
```

Surface card, 1px border, 10px radius, 16px padding. Hover: 1px lift plus
`--shadow`.

## Status line

```html
<p id="status" class="status" role="status" aria-live="polite"></p>
```

Defined once in `base.html`. Empty means `display: none`. `data-tone="error"`
switches to `--danger`. Written only through `setStatus()` in `shell.js`.

## Health line

```html
<span class="health" data-state="ok">ok · v0.2.0 · 3 apps</span>
```

`data-state` is `checking`, `ok`, `degraded`, or `error`. The dot is a `::before`
circle.

## Palette

```html
<dialog id="palette" class="palette" aria-label="Command palette">
  <input id="palette-input" class="palette-input" type="text">
  <ul id="palette-list" class="palette-list" role="listbox"></ul>
  <p class="palette-foot muted">↑↓ move · Enter open · Esc close</p>
</dialog>
```

Row:

```html
<li class="palette-item" role="option" aria-selected="true">
  <img src="…" alt="" width="16" height="16">
  <span class="palette-name">Scratchpad</span>
  <span class="palette-desc">One autosaving note.</span>
</li>
```

Dialog backdrop is a 45% dark wash. Selected row uses `--accent-soft`.

## Rail row

```html
<li class="tool-row" role="option" aria-selected="false" tabindex="0">
  <span class="file-name">scope.html</span>
  <span class="file-path"> (adc)</span>
</li>
```

## Folder row

```html
<li class="folder-item">
  <button class="folder-row" data-path="…" aria-current="true">…/docs/design</button>
  <button class="folder-remove" data-path="…">×</button>
</li>
```

## User menu

```html
<div class="user-menu" data-user-menu>
  <button class="ghost user-menu-button" aria-haspopup="menu" aria-expanded="false">
    <span class="user-name">shaowu</span>
    <svg class="user-menu-chevron" …></svg>
  </button>
  <div class="menu" role="menu" hidden>
    <button id="theme-toggle" class="menu-item theme-toggle" role="menuitem"
            aria-label="Theme: Auto. Switch to Light.">
      <svg class="theme-icon" viewBox="0 0 16 16" width="14" height="14">…</svg>
      <span class="theme-label">Auto</span>
    </button>
    <div class="menu-sep" role="separator"></div>
    <a class="menu-item" role="menuitem" href="/settings">Settings</a>
    <button class="menu-item" role="menuitem" id="logout-button">Log out</button>
  </div>
</div>
```

One toggle, not three buttons. Each click cycles `Auto → Light → Dark → Auto`,
updates the label and `aria-label` ("Theme: Light. Switch to Dark."), sets
`data-theme` on `<html>`, and writes `localStorage["webtools:theme"]`.

Right-aligned in the bar. The name truncates at 160px. The chevron flips while
open. `shell.js` opens and closes it; it closes on outside click and `Escape`.
The `#logout-button` lives here, not in the app header.

## Edge handle

```html
<button id="rail-toggle" class="rail-handle" aria-controls="tool-rail" aria-expanded="true">
  <svg class="rail-handle-icon" …></svg>
</button>
```

## Settings card

```html
<section class="settings-card">
  <h2 class="settings-title">Data</h2>
  <p class="muted">…</p>
  <div class="settings-actions">…</div>
</section>
```

## Info grid

```html
<dl class="info-grid">
  <dt>Version</dt><dd>0.2.0</dd>
</dl>
```

Two-column grid, `max-content 1fr`, mono values, muted labels.

## Empty and loading states

- List empty: `.rail-empty` paragraph with one sentence.
- App grid empty: impossible with a non-empty registry; no component.
- Loading: no skeleton for the current apps. The renderer uses `.skeleton` rows
  while scanning.
- Failure: status line, never an alert or a modal.
