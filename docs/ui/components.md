# Components

Every component is a class or a small class set in `app.css`. No inline `<style>` blocks or markup `style=` attributes; CSSOM writes for runtime positioning and sizing are allowed, as the renderer uses.
Icons are inline SVG, `aria-hidden="true"`, `currentColor` stroke.

The unified Settings page, group rows, app rows, and autosave chip follow
`docs/ui/settings-unified.md`; the visual reference is
`docs/design/settings-unified.html`. The home-page components and the quick menu
still follow `docs/ui/settings-redesign.md`. This file lists the components, not
the full behaviour.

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

28 × 28, 1px border, 6px radius. On Settings the hit area is 44×44px; the
visible box stays 28×28.

## Button

```html
<button class="ghost">Reload</button>
<button class="primary">Save</button>
```

Base `button` is the neutral variant. `.ghost` is the toolbar variant used in
headers and rows. `.primary` is accent-filled and reserved for the primary action
of its scope. On Settings there is one per section: `Save title`, or `New group`
/ `Create a group`. Disabled buttons drop to 50% opacity.

On Settings every target is at least 44×44px. Visible buttons stay 36px high and
gain an invisible `::after` hit ring; inputs and selects are 44px tall. The
`.page-settings` body scope owns those rules.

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

28 × 28 on the home page; 36 × 36 on Settings, where each target gains a 44px
hit ring. 1px `--border`, `--radius-sm`, `--surface`, muted icon. Hover uses
`--row-hover` and `--text`; the SVG is 14px on home and 16px on Settings. Used by
the Settings group-row and app-row up/down controls. Disabled buttons use the
native `disabled` attribute. Each accessible name includes its target
(`Move group Daily up`, `Move Scratchpad down`).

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

## Folder manager row

```html
<li class="folder-item is-current" data-path="…">
  <div class="folder-info" title="…">
    <span class="folder-name">Design tools</span>
    <span class="folder-path">…/docs/design</span>
  </div>
  <div class="folder-actions">
    <button class="folder-edit" data-path="…" aria-label="Edit Design tools">
      <svg class="folder-icon" viewBox="0 0 16 16" …></svg>
    </button>
    <button class="folder-remove" data-path="…" aria-label="Remove Design tools">
      <svg class="folder-icon" viewBox="0 0 16 16" …></svg>
    </button>
  </div>
</li>
```

A row is static text plus two icon actions. The text is not a button and is not
focusable: the row does not select a folder, the folder selector does.
`is-current` adds the 2px accent bar and tints `.folder-info`; there is no
`aria-current` on the row. Editing swaps the row for `form.folder-edit-form`
inside `li.folder-item.is-editing`. See `docs/ui/html-render-rail.md` for the
add group, the edit form, and the manager/selector split.

## Folder picker

```html
<div class="folder-picker">
  <div class="folder-picker-head">
    <label class="field-label" for="folder-select">Folder</label>
    <button type="button" id="reload-files" class="folder-reload"
            aria-label="Reload the file list" title="Reload the file list">
      <svg class="folder-icon" viewBox="0 0 16 16" width="14" height="14"
           aria-hidden="true" focusable="false">…</svg>
    </button>
  </div>
  <select id="folder-select" class="folder-select" title="…">…</select>
  <p class="folder-picker-path" title="…">/mnt/projects/webapp/docs/design</p>
</div>
```

Inset `--surface-2` block with a 1px border and `--radius-md`, matching
`.folder-add`. A native select at 100% width whose options are nicknames, over a
muted mono line that repeats the full path of the open folder. Disabled with a
single option (`No saved folders`, `Loading folders…`) when there is nothing to
choose. The line is hidden while no folder is open. It is re-rendered on every
state change even while the rail is closed, so opening the rail shows current
values and not a stale select.

The header row is `justify-content: space-between` and 24px tall — the height of
the button — so it adds nothing to the block. The reload control is the same
24×24 borderless icon button as the folder-row pencil and trash, with a 14px
stroke arc and arrowhead; it takes a `--row-hover` background and `--text` on
hover and the shared focus ring. It is `disabled` when no folder is open or while
settings restore, and `aria-disabled="true"` while a scan runs so the press does
not move focus. It re-scans the open folder and refreshes the list, keeping the
filter, the sort, the keyboard cursor, and the selected file when it is still
listed; errors go to the status line. The pane header's text `Reload` is a
different control — it re-requests the iframe — which is why this one is named
`Reload the file list` rather than `Reload`.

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

## Edge strip

```html
<div class="edge-strip">
  <button id="manager-toggle" class="edge-toggle" aria-controls="folder-manager"
          aria-expanded="false" aria-label="Toggle the folder manager"
          title="Show the folder manager">…</button>
  <button id="rail-toggle" class="edge-toggle" aria-controls="tool-rail"
          aria-expanded="true" aria-label="Toggle the file list"
          title="Hide the file list">…</button>
</div>
```

28px column, `--surface`, hairline right border, two 24×24 borderless icon
buttons with a 4px gap. Order is folder manager, then file list — the same order
as the rails they control. Below 760px the strip turns horizontal and keeps both
buttons side by side. The control lives outside both rails so it survives
closing them.

One rail is open at a time, or neither. `body[data-active-rail]` holds
`manager`, `files` (the default, and what the markup above ships), or `none`, and
each toggle's `aria-expanded` states whether its own rail is the open one.

- Pressing the manager toggle opens the manager and closes the file rail;
  pressing it again closes the manager and leaves `none`.
- Pressing the rail toggle does the same for the file rail.
- `aria-expanded="false"` dims that icon to 55% and its title flips from `Hide …`
  to `Show …`. In `none` both are false and both dim.
- The closed rail is `display: none`, so it leaves the layout, the tab order, and
  the accessibility tree. Both asides are one `.sidebar` box at one width,
  `--rail-w`; the single `#rail-resizer` sits after both, follows whichever is
  open, and is hidden only when neither is (`data-active-rail="none"`).
- The pressed toggle keeps focus, including when the press closes the rail.
- The choice is stored in `localStorage["webtools:active-rail"]`; a missing or
  unknown value means `files`.

## Settings subpages

```html
<header class="bar">…</header>
<nav class="settings-subnav" aria-label="Settings pages">
  <div class="settings-subnav-inner">
    <a href="/settings/general" aria-current="page">General</a>
    <a href="/settings/apps">Apps &amp; groups</a>
  </div>
</nav>
<main class="settings">
  <div class="settings-body">
    <div class="settings-column">
      <section class="settings-section" id="portal" aria-labelledby="portal-heading">
        <div class="settings-section-head">
          <h2 class="settings-heading" id="portal-heading">Portal title</h2>
          <span class="settings-section-rule" aria-hidden="true"></span>
        </div>
        <div class="settings-card settings-card--pad">…</div>
      </section>
      …
    </div>
  </div>
</main>
```

The shared shell lives in `settings_base.html`; `settings_general.html` and
`settings_apps.html` supply the content. `.settings-subnav` sits outside `main`,
between the bar and the scroll container. It is a full-bleed opaque `--bg` band
with a bottom hairline; `.settings-subnav-inner` centers a wrapping flex row of
44px tab links in the same 960px column as the page content. The current tab has
`aria-current="page"`, an `--accent-soft` background, `--accent` text, and medium
weight. There is no in-page anchor nav.

`.settings` is the scroll container with no padding. `.settings-body` supplies
16px page padding, or 32px at ≥720px. `.settings-column` is 960px max and
centered.

`.settings-section` is 32px below the previous one. `.settings-section-head` is
a wrapping flex row of an `h2` (`.settings-heading`, 14px/550, sentence case), a
1px `.settings-section-rule`, and an optional `.save-chip`.

`.settings-card` is the flat surface (no shadow). `.settings-card--pad` adds 16px
padding. `.settings-panel` is the same surface with padding 0 and a tinted
`.panel-head` (`--surface-2`, 8px 16px, bottom hairline). `.panel-title` is the
12.5px uppercase muted `h3`; `.panel-count` is mono 12.5px. Two stacked panels sit
in `.apps-groups-ready` with a 12px gap.

Portal title form:

```html
<form class="title-form" id="portal-form" novalidate>
  <label class="title-label" for="portal-title">Top-bar title</label>
  <div class="title-row">
    <input class="title-input" id="portal-title" type="text" maxlength="40"
           value="{{ brand }}" required
           aria-describedby="portal-hint portal-state portal-error">
    <button class="primary" type="submit" id="portal-save" disabled>Save title</button>
    <p class="title-state" id="portal-state" role="status" aria-live="polite"></p>
  </div>
  <p class="field-error" id="portal-error" role="alert" hidden></p>
  <p class="title-hint" id="portal-hint">Shown in the top bar and in every page title.</p>
</form>
```

`.title-input` is 44px high and caps at 420px. `.title-row` wraps; below 560px the
input takes a full row and the button/state follow. `.title-state` reserves a line
and uses `--text` for dirty/saving and `--danger` for `Not saved.`.
`.field-error` is the inline alert. `.title-hint` is 12.5px muted.

Data: `.settings-copy` is the 14px sentence (68ch max); `.settings-actions` is a
wrapping row of neutral buttons; `.file-label` is the Import control with a real
button box and a `:focus-within` ring; `.settings-hint` is 12.5px muted, with a
`<strong>` lead on `Import replaces all settings.`.

About uses `.about-list` / `.about-row`:

```html
<dl class="about-list">
  <div class="about-row"><dt>Version</dt><dd>0.2.0</dd></div>
</dl>
```

Each row is a `minmax(120px, 180px) 1fr` grid with 8px block padding and a
hairline between rows. Values are mono 12.5px and wrap anywhere. Below 560px the
row becomes one column.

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

The list lives in `.settings-panel` under a `.panel-head` with
`h3.panel-title`, `.panel-count`, and `#new-group`. Rows are a
`minmax(0, 1fr) auto` grid with 12/16 padding and a hairline between rows.
`.group-row-name` is weight 550 and ellipsises; `.group-row-count` is 12.5px
muted. `.row-action` is borderless and muted with a 36px minimum height;
`.danger-text` is `--danger`. Up/down are `.icon-button`s, 36×36 on Settings with
a 44px hit ring, disabled at the ends.

Renaming swaps the name for `.group-row-input` (260px max, 44px high). A failed
commit shows `.group-row-error` in `--danger`, spanning both columns, with
`aria-invalid` and `aria-describedby` on the input.

## Autosave chip

```html
<span class="save-chip" data-state="saved">All changes saved</span>
```

On the unified Settings page the chip is a 24px tag in the Apps & groups
section head, not the Groups panel head. Inline-flex with a 6px `::before` dot
and 12.5px muted text. `data-state` is `saved` (`--success` dot), `saving`
(`--text-muted` dot), or `error` (`--danger` text and dot). It is hidden during
loading and load error. It is not a live region; a separate visually hidden
polite region announces `All changes saved.` after the queue drains, and the
status line carries receipts and failures.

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
<section class="settings-panel" id="apps-panel" aria-labelledby="apps-heading">
  <div class="panel-head">
    <h3 class="panel-title" id="apps-heading">Apps</h3>
  </div>
  <div id="apps-body">…</div>
</section>
```

The Apps panel is a `.settings-panel` with a `.panel-head` holding only the `h3`.
`#apps-body` renders one of loading, load-error, empty-registry, or normal. Normal
renders one `.apps-group` per group plus Ungrouped, each with an `.apps-group-head`
and an `.apps-list` of `.app-row`s. App-section headings are `h4` elements using
`.app-group-title` and `.app-group-count`.

```html
<section class="apps-group" data-group-id="g-3f9a1c0b7d2e">
  <div class="apps-group-head">
    <h4 class="app-group-title">Daily</h4>
    <span class="app-group-count">2</span>
  </div>
  <ul class="apps-list">
    <li class="app-row" data-slug="scratchpad">
      <div class="app-row-main">
        <img class="app-icon" src="/static/img/apps/scratchpad.svg" alt=""
             width="20" height="20">
        <span class="app-row-text">
          <span class="app-row-name">Scratchpad</span>
          <span class="app-row-meta">
            <span class="app-row-group">Daily</span>
            <span class="app-row-dot" aria-hidden="true">·</span>
            <span class="app-row-desc">One autosaving note.</span>
          </span>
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
`.app-row-name` is weight 550; `.app-row-meta` is the 12.5px group · description
line; `.app-row-group` is `--text` at weight 550, and `.app-row-desc` is muted.
`.app-row-actions` wraps and right-aligns its controls with an 8px gap.
`.app-row-select` is a native select, 44px high, styled with the input border and
`--radius-sm`. Up/down are `.icon-button`s disabled at the section's ends. Long
text wraps; rows drop to one column below 560px and the select goes full width.

## Time Zones

Full design: `docs/ui/timezone.md`; mockup: `docs/design/timezone.html`. Every
rule is scoped under `.timezone`.

Summary band:

```html
<section class="tz-summary" id="tz-summary" aria-label="Summary">
  <div class="tz-summary-main">
    <p class="tz-summary-reference" id="tz-reference">Reference: New York</p>
    <p class="tz-summary-clock">
      <span class="tz-clock" id="tz-clock">09:12:44</span>
      <span class="tz-summary-date" id="tz-today">Mon 9 Mar 2026</span>
      <span class="tz-summary-offset" id="tz-offset">UTC-04:00</span>
    </p>
  </div>
  <p class="tz-summary-count" id="tz-count">2 cities</p>
  <label class="tz-format"><input type="checkbox" id="tz-format"> 24-hour time</label>
</section>
```

`.tz-summary` is `--surface-2` with a border and `--radius-md`. The clock is
mono, 14px, medium, tabular. Date and offset are 12.5px muted; the offset is
mono. The format checkbox is 16px inside a 44px label.

Section head:

```html
<div class="tz-section-head">
  <h2 class="tz-heading">Cities</h2>
  <span class="tz-rule" aria-hidden="true"></span>
  <div class="tz-add">
    <label class="tz-add-label" for="tz-add">Add a city</label>
    <select id="tz-add">…</select>
  </div>
  <span class="save-chip" id="tz-save-state" role="status" aria-live="polite"></span>
</div>
```

`.tz-heading` is 14px/550 sentence case; `.tz-rule` is a 1px filler. The add
select is 44px and caps at 280px. The save chip reuses `.save-chip`; an empty
chip is visually hidden.

City row:

```html
<li class="tz-city tz-city--reference" tabindex="-1">
  <div class="tz-city-identity">
    <h3 class="tz-city-name">New York</h3>
    <code class="tz-city-zone">America/New_York</code>
  </div>
  <div class="tz-city-block tz-city-now">…</div>
  <div class="tz-city-block tz-city-meeting">…</div>
  <div class="tz-city-actions">
    <button class="ghost" aria-label="Set London as the reference">Set as reference</button>
    <button class="ghost tz-danger" aria-label="Remove London">Remove</button>
  </div>
</li>
```

The list is one bordered surface. Rows are a four-column grid at desktop and
stack below 760px; below 420px actions become a row under the identity. Block
labels are 12.5px uppercase muted; times are mono 14px tabular; dates and meta
are 12.5px muted. The reference row gets `--surface-2` and a 2px accent bar.
Badges use `.tz-badge--work`, `.tz-badge--off`, and `.tz-badge--night`.

Meeting controls:

```html
<div class="tz-meeting-controls">
  <div class="tz-field tz-field--date"><label for="tz-date">Date in New York</label><input type="date" id="tz-date"></div>
  <div class="tz-field tz-field--time"><label for="tz-time">Time in New York</label><input type="time" id="tz-time" step="60"></div>
  <button class="ghost" id="tz-now">Now</button>
</div>
<p class="tz-meeting-summary" id="tz-meeting-summary"></p>
<p class="tz-working-count"></p>
<p class="tz-notice" id="tz-notice" role="status" hidden></p>
```

Inputs and Now are 44px. The summary is 14px/550; the count and notice are
12.5px muted. The notice has a top hairline and is hidden when there is no gap
or fold.

Timeline:

```html
<div class="tz-timeline-scroll" id="tz-timeline-scroll" role="region" tabindex="0">
  <table class="tz-table" id="tz-timeline">
    <thead><tr><th class="tz-corner" scope="col">…</th><th class="tz-hour" scope="col">09</th>…</tr></thead>
    <tbody><tr><th class="tz-row-head" scope="row">New York</th><td class="tz-cell tz-cell--work">09</td>…</tr></tbody>
  </table>
</div>
```

The scroll region owns horizontal overflow. The table uses separate borders and
2px spacing. The first column is sticky at 132px. Cells are 40px, mono 12.5px.
`.tz-cell--work`, `.tz-cell--off`, and `.tz-cell--night` carry the
classification; `.tz-cell--weekend` adds a dashed outline;
`.tz-cell--selected` adds a 2px accent ring and weight. `.tz-daymark` is a 9px
superscript. The selected header carries `aria-current="time"` and a small
marker. No cell is focusable.

Legend:

```html
<ul class="tz-legend">
  <li><span class="tz-swatch tz-cell--work" aria-hidden="true"></span>Working hours — 09:00–17:59, Monday–Friday</li>
  …
</ul>
```

16px swatches, flex wrap, 12.5px text. The weekend swatch uses the dashed
outline; the selected swatch uses the 2px ring.

States: `.tz-skeleton` rows during loading; `#tz-load-error` is a bordered alert
with Retry; `#tz-empty` is a bordered block with a title, sentence, and primary
button. `.tz-warning-line` carries a 2px danger bar. `.tz-hint` and `.tz-limit`
are 12.5px muted.

## Calculator

Full design: `docs/ui/calculator.md`; mockup: `docs/design/calculator.html`.
Every rule is scoped under `.calculator`. The app has no API and no server
state.

Mode tabs:

```html
<div class="calc-tabs" id="calc-tabs" role="tablist" aria-label="Calculator mode">
  <button class="calc-tab" role="tab" id="calc-tab-standard" aria-selected="true"
          aria-controls="calc-panel" data-mode="standard">Standard</button>
  <button class="calc-tab" role="tab" id="calc-tab-scientific" aria-selected="false"
          aria-controls="calc-panel" data-mode="scientific">Scientific</button>
  <button class="calc-tab" role="tab" id="calc-tab-programmer" aria-selected="false"
          aria-controls="calc-panel" data-mode="programmer">Programmer</button>
</div>
```

The bar follows the Settings subnav: one bottom hairline; the selected tab is
`--text` with a 2px `--accent` underline and carries `aria-selected`.

Display:

```html
<div class="calc-display">
  <div class="calc-display-head">
    <button class="calc-tag calc-tag--button" id="calc-angle" hidden>DEG</button>
    <span class="calc-tag" id="calc-width" hidden>QWORD · signed</span>
    <span class="calc-tag" id="calc-memory-marker" hidden>M</span>
  </div>
  <p class="calc-expression" id="calc-expression"></p>
  <output class="calc-result" id="calc-result" aria-live="off">0</output>
  <p class="calc-notice" id="calc-notice" role="status" hidden></p>
</div>
```

`.calc-display` is `--surface-2`, bordered, `--radius-md`. The expression is
mono 12.5px muted, one line, scrolling to its end. The result is
`clamp(24px, 3.6vw, 72px)`, mono, tabular, right-aligned, never wrapped; it scrolls
inside the display if needed. `[data-tone="error"]` sets `--danger`.

Base rows (Programmer): a `role="radiogroup"` of full-width buttons, one per
base, each with a 12.5px label and a mono value. The checked row gets
`--row-selected` and a 3px accent bar. Long BIN values scroll inside the row.

Width row: a segmented `role="radiogroup"` (`BYTE`, `WORD`, `DWORD`, `QWORD`)
plus a native `Signed values` checkbox. Both are 44px targets.

Strips: one `.calc-strip` above the keypad with five equal-width buttons,
40px tall and a 44px hit area: `MC MR M+ M− MS`. Scientific adds a 4 × 4
`.calc-fnpad` (`2nd sin cos tan / ln log10 x² x^y / √ 1/x n! π / e EXP ( )`).
`2nd` is an `aria-pressed` toggle. The angle button sits in the display head,
cycles `DEG`/`RAD`/`GRAD`, and states the unit in its accessible name.

Programmer carries the base readouts and the 64-cell ladder. From 1280px the panel
turns into a two-column grid — six-column pad left, 16 × 4 ladder right, memory,
width and bit-operation strips on one row, the four base readouts on one line — so
the mode fits a 768px-tall window instead of a 1340px one. Below 1280px it stays
stacked. Rules: `docs/ui/calculator.md` §6.6.

The page is one viewport tall at ≥1000px: the display and strips keep their height
and the keypad rows stretch to fill the rest, while the history list scrolls
inside its own aside. It also fills the width: no content `max-width`, the pad
takes what the 280-480px history aside leaves, and the readout and key labels
scale with `clamp()`. Full rules: `docs/ui/calculator.md` §2.1 and §11.1.

Keypad:

```html
<div class="calc-keypad" id="calc-keypad" role="group" aria-label="Keys" data-cols="4">
  <button class="calc-key calc-key--muted" data-key="clear">C</button>
  …
</div>
```

The group is one tab stop; keys use roving `tabindex` and arrow movement.
Columns come from `data-cols` (4 Standard and Scientific, 6 Programmer). Keys are
at least 48px tall, 44px at ≤560px, and grow when the window leaves spare height
(§2.1). Digits are `--surface`; operators and functions `--surface-2`;
`=` is `--accent` with `--accent-fg`; disabled digits are native-disabled with
muted text. The Programmer `=` is the only spanning key (`data-span="2"`).

Bit ladder:

```html
<div class="calc-bits" id="calc-bits" role="group" aria-label="Bits">
  <button class="calc-bit" data-bit="63" aria-pressed="false" aria-label="Bit 63">63</button>
  …
</div>
```

Eight columns, highest bit first. Each cell shows the bit index and its `0`/`1`.
A set bit is accent-soft; a bit at or above the width is disabled, muted, and
`aria-disabled`. Cells are at least 32 × 44px (32 × 36px at 320px).

History:

```html
<aside class="calc-history" aria-labelledby="calc-history-title">
  <div class="calc-history-head">
    <h2 class="calc-history-title" id="calc-history-title">History</h2>
    <button class="ghost" id="calc-clear-history">Clear history</button>
  </div>
  <ol class="calc-history-list" id="calc-history"></ol>
  <p class="calc-history-empty" id="calc-history-empty">No calculations yet.</p>
</aside>
```

A bordered `--surface` aside, `clamp(280px, 22vw, 480px)` wide at ≥1000px and
stacked below at narrower widths. Rows are buttons: expression 12.5px muted, result mono 14px
right-aligned. At ≥1000px the list fills the aside and is the only thing that
scrolls (`calculator.md` §2.1); below that it caps at 240px.
Empty state is one muted sentence; Clear history is disabled when empty.

States: error copy in `--danger` on the result with the expression kept; the
notice line under the result; the `M` marker for a set memory; no loading state.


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
- Settings Apps & groups: one state container renders `.settings-loading` with
  static `.skeleton-row`s, `.settings-load-error` (alert, title, sentence,
  Retry), or the ready state. Loading and load error replace both panels; there
  is no partial panel. `.settings-empty` is the shared empty block for no groups
  and no apps.
- `.groups-loading`, `.groups-empty*`, and `.groups-load-error*` are retired.
- Failure elsewhere: status line, never an alert or a modal. Row validation is
  the one inline `role="alert"` exception.
