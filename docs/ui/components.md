# Components

Every component is a class or a small class set in `app.css`. No inline `<style>` blocks or markup `style=` attributes; CSSOM writes for runtime positioning and sizing are allowed, as the renderer uses.
Icons are inline SVG, `aria-hidden="true"`, `currentColor` stroke.

The Settings hub, group rows, app rows, and autosave chip follow
`docs/ui/settings-redesign.md`; the visual reference is
`docs/design/settings-redesign.html`. This file lists the components, not the
full behaviour.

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

Selected:

```html
<a class="app-card selected" href="/apps/scratchpad" data-index="2" data-slug="scratchpad" draggable="true">
```

`.selected` uses `--row-selected` and an `--accent` border. Cards are draggable;
a drag adds `.drag-source` (50% opacity) and `body.dragging` sets the grabbing
cursor.

## Group section

```html
<section class="app-group" data-group-id="g-3f9a1c0b7d2e">
  <div class="app-group-head">
    <h3 class="app-group-title">Daily</h3>
    <span class="app-group-count muted">2</span>
  </div>
  <ul class="app-grid">…</ul>
</section>
```

`.app-group-title` matches `.home-title`: 12.5px, 550 weight, uppercase,
letter-spacing, muted. The count is the same muted size. Section heads use
`--space-2` gaps and sit 8px above their grid. Group heads carry only the name
and count; there is no management control on home. The trailing Ungrouped
section carries `data-ungrouped`. With no groups the single flat section carries
`.app-group-flat` and no head.

## Icon button

```html
<button type="button" class="icon-button" data-move="up"
        aria-label="Move group Daily up">…</button>
```

28 × 28, 1px `--border`, `--radius-sm`, `--surface`, muted icon. Hover uses
`--row-hover` and `--text`; the SVG is 14px. Used by the group-row and app-row
up/down controls. Disabled buttons use the native `disabled` attribute. Each
accessible name includes its target (`Move group Daily up`,
`Move Scratchpad down`).

## Drop indicators

- `.app-card.drop-before` — inset 3px accent bar on the left edge.
- `.app-card.drop-after` — inset 3px accent bar on the right edge.
- `.app-grid.drop-hover` — 1px dashed `--border-strong` outline, 4px offset.
- `body.dragging .app-grid` — minimum height 64px so an empty group is a target.

No element uses an inline style; the indicators are classes only.

## Status line

```html
<p id="status" class="status" role="status" aria-live="polite"></p>
```

Defined once in `base.html`. Empty means `display: none`. `data-tone="error"`
switches to `--danger`. Written only through `setStatus()` in `shell.js`.

The home page overrides the `status` block and renders the same `#status` region
as `.status-inline` inside `.home-foot`, beside the health line. The hint is
hidden while `#status` has text, so selection and status messages are not
duplicated in a second bar.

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

## Settings hub

```html
<main class="settings">
  <div class="settings-grid">
    <section class="settings-card" aria-labelledby="portal-heading">
      <div class="settings-card-head">
        <h2 class="settings-title" id="portal-heading">Portal title</h2>
      </div>
      <form class="settings-form">…</form>
    </section>
    …
  </div>
</main>
```

`.settings` is 960px wide and centred with 16/32px padding. `.settings-grid` is
`repeat(auto-fit, minmax(min(320px, 100%), 1fr))` with a `--space-3` gap, so four cards form
2×2 when they fit and one column otherwise. `.settings-card` uses `--surface`, a
1px `--border`, `--radius-md`, and 16px padding. `.settings-card-head` is a flex
row with a `--space-2` gap and a `--space-3` bottom margin.

The four cards are Portal title, Apps & groups, Data, and About. Only `Save
title` is `.primary`. `.settings-link` is the accent text link (`Manage apps &
groups →`); `.settings-summary` is base size at weight 550; `.settings-hint` is
12.5px muted. The Data card's import control is a `.file-label` with a real
button box and a `:focus-within` ring.

## Group row

```html
<ol class="groups-list" role="list">
  <li class="group-row">
    <div class="group-row-main">
      <span class="group-row-name">Daily</span>
      <span class="group-row-count">2 apps</span>
    </div>
    <div class="group-row-actions">
      <button class="icon-button" aria-label="Move group Daily up" disabled>…</button>
      <button class="icon-button" aria-label="Move group Daily down">…</button>
      <button class="row-action" aria-label="Rename group Daily">Rename</button>
      <button class="row-action danger-text" aria-label="Delete group Daily">Delete</button>
    </div>
  </li>
</ol>
```

`.groups-panel` is a `.settings-card` with padding 0 and a `.groups-panel-head`. Rows are a `minmax(0, 1fr) auto` grid with 12/16 padding
and a hairline between rows. `.group-row-name` is weight 550 and ellipsises;
`.group-row-count` is 12.5px muted. `.row-action` is borderless and muted with a
28px minimum height; `.danger-text` is `--danger`. Up/down are `.icon-button`s,
disabled at the ends.

Renaming swaps the name for `.group-row-input` (240px max). A failed commit
shows `.group-row-error` in `--danger`, spanning both columns, with
`aria-invalid` and `aria-describedby` on the input.

## Autosave chip

```html
<span class="save-chip" data-state="saved">All changes saved</span>
```

Inline-flex with a 6px `::before` dot and 12.5px muted text. `data-state` is
`saved` (`--success` dot), `saving` (`--text-muted` dot), or `error` (`--danger`
text and dot). It is not a live region; the status line announces results.

## Context menu

```html
<div id="context-menu" class="context-menu" role="menu" hidden></div>
<div id="context-submenu" class="context-menu context-submenu" role="menu" hidden></div>
```

Positioned with CSSOM `left`/`top` and clamped to the viewport. `.menu-item` is
a full-width flex button; `.menu-item-label` wraps long labels, `.menu-item-meta`
holds the destination count or chevron, `.menu-sep` separates groups,
`.menu-item-danger` colours Delete, and `[aria-disabled="true"]` dims to 45%.
`.context-hint` carries the limit/selection note. The submenu is the same
surface with `.context-submenu`. Keyboard focus uses roving `tabindex`; the menu
is not a focus trap and closes on outside pointerdown, scroll, resize, `Escape`,
or `Tab`.

## Apps panel

```html
<section class="settings-card apps-panel" aria-labelledby="apps-heading"
         aria-busy="true" data-state="loading">
  <div class="settings-card-head apps-panel-head">
    <h2 class="settings-title" id="apps-heading">Apps</h2>
  </div>
  <div id="apps-body">…</div>
</section>
```

The Apps panel is a `.settings-card` with padding 0. `#apps-body` renders one
of loading, load-error, empty-registry, or normal. Normal renders one
`.apps-group` per group plus Ungrouped, each with an `.apps-group-head`
(name + count) and an `.apps-list` of `.app-row`s.

```html
<section class="apps-group" data-group-id="g-3f9a1c0b7d2e">
  <div class="apps-group-head">
    <h3 class="app-group-title">Daily</h3>
    <span class="app-group-count muted">2</span>
  </div>
  <ul class="apps-list">
    <li class="app-row" data-slug="scratchpad">
      <div class="app-row-main">
        <img class="app-icon" src="/static/img/apps/scratchpad.svg" alt=""
             width="20" height="20">
        <span class="app-row-text">
          <span class="app-row-name">Scratchpad</span>
          <span class="app-row-group">Daily</span>
          <span class="app-row-desc">One autosaving note.</span>
        </span>
      </div>
      <div class="app-row-actions">
        <button class="icon-button" aria-label="Move Scratchpad up">…</button>
        <button class="icon-button" aria-label="Move Scratchpad down">…</button>
        <select class="app-row-select" aria-label="Group for Scratchpad">…</select>
      </div>
    </li>
  </ul>
</section>
```

`.app-row` is a `minmax(0, 1fr) auto` grid with a hairline between rows.
`.app-row-main` holds a 20px `.app-icon` and a `.app-row-text` column.
`.app-row-name` is weight 550; `.app-row-group` and `.app-row-desc` are 12.5px
muted. `.app-row-actions` wraps and right-aligns its controls.
`.app-row-select` is a native select styled with the input border and
`--radius-sm`. Up/down are `.icon-button`s disabled at the section's ends. Long
text wraps; rows drop to one column below 560px.

## Info grid

```html
<dl class="info-grid">
  <dt>Version</dt><dd>0.2.0</dd>
</dl>
```

Two-column grid, `max-content 1fr`, mono values, muted labels.

## Empty and loading states

- Rail empty: `.rail-empty` paragraph with one sentence.
- App grid empty: impossible with a non-empty registry; no component.
- Renderer loading: `.skeleton` rows while scanning.
- Apps & groups page: `.groups-loading` with `.skeleton-row`, `.groups-empty`
  (folder icon, title, sentence, CTA), and `.groups-load-error` (title,
  sentence, Retry). The empty-groups state hides the toolbar New group.
- Apps panel: the same loading and load-error components with app-specific copy,
  plus a `.groups-empty` block for an empty registry.
- Failure elsewhere: status line, never an alert or a modal. Row validation is
  the one inline `role="alert"` exception.
