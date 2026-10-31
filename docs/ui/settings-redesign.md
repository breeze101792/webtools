# Settings redesign

Home-page design handoff. The Settings parts are retired.

> **Status: retired for Settings; current for the home page.**
>
> The Settings hub (§5) and the `/settings/groups` subpage (§6) were replaced by
> two Settings subpages, `/settings/general` and `/settings/apps`, under one
> shared shell. For Settings use `docs/ui/settings-unified.md` and
> `docs/design/settings-unified.html`. This document remains the source of truth
> for the home page (§7–§8), its right-click menu, and the home-page decisions
> D3 and D9. Everything under §5, §6, the Settings rows of §9, §11, §12, and §14
> is kept for history and must not be implemented.

> **Update — right-click restored, visible `⋯` removed.** The home page keeps no
> visible `⋯` buttons and no group action buttons. Right-click or `Shift+F10`
> opens the quick menu for cards, group heads, and empty space, as recorded in
> §7 and §8. Full app and group management moved to `/settings/apps`.

- Historical mockup: `docs/design/settings-redesign.html` (the Settings screens
  are superseded by `docs/design/settings-unified.html`)
- Tokens: `docs/ui/tokens.md` (unchanged; no new colour tokens)
- Current pages: `docs/ui/pages.md`
- Current components: `docs/ui/components.md`
- Current Settings design: `docs/ui/settings-unified.md`
- API: `docs/contracts/api.md`
- Data model: `docs/architecture/data-model.md`

For the home page, this document remains the source of truth. Where it and an
older page disagree, this document wins and `pages.md` / `components.md` have
been updated to match. For Settings, `docs/ui/settings-unified.md` wins.

---

## 1. Goal

The home page is for opening apps, not for editing structure. Today it carries
a `New group` button, per-group `Rename` and `Delete` buttons, and an inline
rename field. That chrome crowds the grid and exposes destructive actions next
to the thing the user came to click.

The redesign:

1. Removes every visible `⋯` button and every group action button from the home
   page. Right-click and `Shift+F10` still open the quick menu.
2. Moves **all** app and group management to one subpage under Settings:
   `/settings/groups`, titled **Apps & groups**.
3. Keeps direct manipulation on home: drag to arrange, Ctrl/Cmd+click and
   Shift+click to select, and `Alt`+arrow keyboard moves.
4. Turns `/settings` into a calm hub of four cards.
5. Keeps the existing tokens, type scale, surfaces, and interaction model.

Nothing here changes what a group *is*: a named, ordered list of app slugs. The
existing `PUT /api/settings/portal` contract still writes the whole layout.

---

## 2. Decisions and assumptions

These are deliberate; implement them unless the product owner says otherwise.

| # | Decision | Why |
| --- | --- | --- |
| D1 | **Group management autosaves.** `/settings/groups` has no Save button. A status chip reports `All changes saved` / `Saving…` / `Could not save — change undone.` | The home page already autosaves the layout optimistically with rollback. Two save models for one document would be worse. The brief's "saving" state is the chip. |
| D2 | **Delete is immediate and never deletes apps.** No confirmation dialog. Its apps move to the end of Ungrouped in order, and the status line says so. | Apps and their data are preserved; only grouping is lost, and it is cheap to recreate. This matches the previous behaviour and avoids a modal for a low-risk action. |
| D3 | **Home has no visible management buttons, but keeps a right-click menu.** The `.home-more` and `.app-group-more` buttons stay removed; `#context-menu` / `#context-submenu` and `home/menu.js` are restored. | The user rejected visible `⋯` controls but needs right-click for quick moves. Full management stays in Settings. |
| D4 | **The Settings pages use the standard shell bar** (back link, title, palette button, user menu) and drop the standalone header `Log out` button. Logout stays in the user menu. | Matches `app_base.html` and removes the duplicate `#logout-button` id. |
| D5 | **Group reorder is up/down, not drag.** Available from the home group menu and the groups subpage. | Cheap: it swaps two array entries and PUTs the layout. Drag reordering on the management page would require a second DnD implementation for little gain. |
| D6 | **Apps and groups share one subpage.** The Groups panel manages group structure; the Apps panel moves individual apps between sections. | One screen answers both "which groups exist" and "which app lives where". A second subpage would split one mental model across two pages. |
| D7 | **`/settings/groups` reads `GET /api/settings/portal` and `GET /api/apps` in parallel, then renders client-side.** The hub stays server-rendered. | Gives real loading, load-error, and retry states and a fresh read when the page is opened in a second tab. Both endpoints already exist; see §13. |
| D8 | **The hub is 960px wide with a 2×2 card grid; the Apps & groups page is 760px wide.** | The hub scans better as a grid; a management list reads better narrow. Both reuse the existing `760px` content width where it matters. |
| D9 | **Right-click and `Shift+F10` open the home menu; text fields keep the native menu.** | Cards, group heads, and empty home are controlled surfaces. Inputs and text fields still need cut/copy/paste. |
| D10 | **Sample data in the mockup uses six apps.** The real registry is three (`html-render`, `scratchpad`, `host-info`). | Four groups with three apps cannot show the layout honestly. The mockup says so in its caption. |

Out of scope: undo, dragging group headers on the home page, visible `⋯`
buttons, per-group icons or colours, nested groups, and changing the layout
API.

---

## 3. Information architecture

```
Home  /
├── app grid (drag, select, keyboard move, 1–9 shortcuts)
├── right-click / Shift+F10 quick menu (card, group, page)
└── no visible management buttons

Settings  /settings
├── Portal title      (save)
├── Apps & groups     (summary + "Manage apps & groups →")
├── Data              (export / import)
└── About             (version, apps, data directory)

Settings → Apps & groups  /settings/groups
├── Groups panel
│   ├── create group
│   ├── list: name, app count, up/down, rename, delete
│   └── autosave status chip
├── Apps panel
│   ├── sections in layout order: each group, then Ungrouped
│   ├── rows: name, current group, up/down, group select
│   └── empty-registry / loading / load-error states
└── empty / loading / load-error / saving / save-error / validation / max-12
```

The only navigation between the three screens is the back link and the
**Apps & groups** card. Home has no link to the management page at all: settings
is the only place where apps and groups are changed.

---

## 4. Design principles

1. **Use vs. change.** Home is for using apps. Settings is for changing the
   portal. Group editing is a settings task.
2. **One full management surface.** Every app and group action has a labelled
   control in the Apps & groups subpage. The home right-click menu is a quick
   accelerator, not the only path.
3. **No hidden-only controls.** Home has no `⋯` affordance; right-click has a
   visible keyboard equivalent (`Shift+F10` / ContextMenu) and the full page is
   reachable from Settings.
4. **Destructive-looking, not destructive.** Delete moves apps; it never
   deletes them. The copy says so every time.
5. **Autosave with rollback.** One model: optimistic change, single-flight PUT,
   canonical response replaces local state, failure rolls back and reports.
6. **Restraint.** No new colours, no new type sizes, no gradients, no shadows
   beyond `--shadow`. The menu is the only new floating surface.

---

## 5. `/settings` — the hub (retired)

### 5.1 Layout

```
┌──────────────────────────────────────────────────────────────────┐
│ ←  Settings                       [Ctrl K]  [shaowu ▾]           │
├──────────────────────────────────────────────────────────────────┤
│  ┌───────────────────────────┐  ┌───────────────────────────┐    │
│  │ PORTAL TITLE              │  │ APPS & GROUPS             │    │
│  │ Top-bar title             │  │ Manage apps & groups →    │    │
│  │                           │  │ 4 groups · 12 apps        │    │
│  │ [ Bench Tools          ]  │  │ 2 apps in Ungrouped ·     │    │
│  │ Shown in the top bar and  │  │ 12 groups max             │    │
│  │ in every page title.      │  │                           │    │
│  │ [Save title]              │  │                           │    │
│  └───────────────────────────┘  └───────────────────────────┘    │
│  ┌───────────────────────────┐  ┌───────────────────────────┐    │
│  │ DATA                      │  │ ABOUT                     │    │
│  │ One JSON file holds every │  │ Version        0.2.0      │    │
│  │ app's settings…           │  │ Apps           6          │    │
│  │ [Export] [Import]         │  │ Data directory /…/data    │    │
│  └───────────────────────────┘  └───────────────────────────┘    │
└──────────────────────────────────────────────────────────────────┘
  status line (only when there is something to say)
```

- Page: `.settings` with `max-width: 960px`, `margin-inline: auto`,
  `padding: var(--space-4)` and `calc(var(--space-4) * 2)` at ≥720px.
- Card container: `.settings-grid`, CSS grid,
  `repeat(auto-fit, minmax(min(320px, 100%), 1fr))`, gap `var(--space-3)`. Four cards
  become 2×2 at wide widths and one column below ~672px without a media query.
- Card: existing `.settings-card` (surface, 1px border, `--radius-md`,
  `var(--space-4)` padding).
- Card head: `.settings-card-head` — flex row, `align-items: center`,
  `gap: var(--space-2)`, `margin-bottom: var(--space-3)`. The eyebrow title
  loses its bottom margin inside a head.
- No page `h1` in `main`; the bar owns the `h1` (`Settings`).

### 5.2 Markup

```html
<header class="bar">
  <a class="back-link" href="/" aria-label="Back to all apps">←</a>
  <h1 class="brand">Settings</h1>
  <span class="grow"></span>
  <button type="button" class="ghost palette-open" data-palette-open
          aria-label="Open the command palette">
    <kbd>Ctrl</kbd><kbd>K</kbd>
  </button>
  {% include "partials/user_menu.html" %}
</header>

<main class="settings">
  <div class="settings-grid">

    <section class="settings-card" aria-labelledby="portal-heading">
      <div class="settings-card-head">
        <h2 class="settings-title" id="portal-heading">Portal title</h2>
      </div>
      <form id="portal-form" class="settings-form" autocomplete="off">
        <label for="portal-title">Top-bar title</label>
        <input id="portal-title" type="text" maxlength="40" value="{{ brand }}"
               required aria-describedby="portal-hint">
        <p id="portal-hint" class="muted">
          Shown in the top bar and in every page title.
        </p>
        <p id="portal-error" class="form-error" role="alert"></p>
        <div class="settings-actions">
          <button type="submit" class="primary">Save title</button>
        </div>
      </form>
    </section>

    <section class="settings-card" aria-labelledby="groups-heading">
      <div class="settings-card-head">
        <h2 class="settings-title" id="groups-heading">Apps &amp; groups</h2>
        <span class="grow"></span>
        <a class="settings-link" href="/settings/groups">Manage apps &amp; groups
          <span aria-hidden="true">→</span></a>
      </div>
      <p class="settings-summary">{{ group_count }} groups · {{ app_count }} apps</p>
      <p class="settings-hint muted">
        {{ ungrouped_count }} apps in Ungrouped · 12 groups max
      </p>
    </section>

    <section class="settings-card" aria-labelledby="data-heading">
      <div class="settings-card-head">
        <h2 class="settings-title" id="data-heading">Data</h2>
      </div>
      <p class="muted">
        One JSON file holds every app's settings. Export it before an upgrade;
        import it to restore.
      </p>
      <div class="settings-actions">
        <button type="button" id="export-button">Export settings</button>
        <label class="ghost file-label">
          Import settings
          <input id="import-input" type="file" accept="application/json,.json"
                 class="sr-only">
        </label>
      </div>
      <p class="settings-hint muted">Import replaces all settings. There is no merge.</p>
    </section>

    <section class="settings-card" aria-labelledby="about-heading">
      <div class="settings-card-head">
        <h2 class="settings-title" id="about-heading">About</h2>
      </div>
      <dl class="info-grid">
        <dt>Version</dt><dd>{{ version }}</dd>
        <dt>Apps</dt><dd>{{ app_count }}</dd>
        <dt>Data directory</dt><dd>{{ data_dir }}</dd>
      </dl>
    </section>

  </div>
</main>
```

### 5.3 Card specifications

| Card | Content | Action | Notes |
| --- | --- | --- | --- |
| Portal title | `Top-bar title` label, one text input (max 40), helper, inline error | `Save title` (the page's only `.primary`) | Enter submits. Saving updates every `[data-brand]` node and `document.title`; success `Title saved.`; failure writes the API message into `#portal-error` (danger, `role="alert"`). |
| Apps & groups | Summary line and hint; `Manage apps & groups →` link | Link to `/settings/groups` | The only `.primary`-free card. Summary is computed server-side. |
| Data | One sentence; Export button; Import file label | Export downloads `webtools-settings.json`; Import opens the file picker | Import replaces the whole document. Both report through the status line. |
| About | `<dl class="info-grid">` | None | Data directory wraps anywhere; it can be long. |

**Primary actions.** Exactly one `.primary` per screen. The hub's is
`Save title`; the groups page's is `New group`. Export becomes a normal button
so the page is not a field of blue.

**Groups summary states**

| Layout | Summary | Hint | Link |
| --- | --- | --- | --- |
| 0 groups | `No groups yet` | `All {{ app_count }} apps appear in one grid on Home.` | `Manage apps & groups →` |
| ≥1 group, <12 | `{{ n }} groups · {{ m }} apps` (or `1 group`) | `{{ u }} apps in Ungrouped · 12 groups max` (or `1 app`) | `Manage apps & groups →` |
| 12 groups | `12 groups · {{ m }} apps` | `{{ u }} apps in Ungrouped · limit reached` | `Manage apps & groups →` |

### 5.4 Hub states and copy

| State | Where | Copy |
| --- | --- | --- |
| Idle | — | No status; `#status` is empty and hidden. |
| Save in flight | Save button | `Save title` disabled (opacity 50%) until the PUT returns. |
| Save success | `#status` | `Title saved.` |
| Save failure | `#portal-error` | The API message, e.g. `Title must be 1-40 characters`. The top bar keeps its previous value. |
| Export success | `#status` | `Settings exported.` |
| Export failure | `#status` (error tone) | The API message. |
| Import success | `#status` | `Settings imported. Reload to see the restored state.` |
| Import failure | `#status` (error tone) | The API message. |
| Import file not JSON | `#status` (error tone) | `Unexpected token …` from `JSON.parse` is acceptable; do not add a second parser. |

**`file-label` fix.** The current import control is a `<label class="ghost">`
with no box because `.ghost` is only defined for `a.ghost`. The redesign styles
the label as a button-like control:

```css
.file-label {
  display: inline-flex;
  align-items: center;
  padding: var(--space-2) var(--space-3);
  border: 1px solid var(--border);
  border-radius: var(--radius-sm);
  background: var(--surface);
  cursor: pointer;
}
.file-label:hover { background: var(--row-hover); }
.file-label:focus-within {
  outline: 2px solid var(--focus-ring);
  outline-offset: 2px;
}
```

---

## 6. `/settings/groups` — Apps & groups management (retired)

### 6.1 Layout

```
┌──────────────────────────────────────────────────────────────────┐
│ ←  Apps & groups                   [Ctrl K]  [shaowu ▾]          │
├──────────────────────────────────────────────────────────────────┤
│  Groups organise the home page. Deleting a group moves its apps   │
│  to Ungrouped — apps are never deleted.                           │
│  ┌────────────────────────────────────────────────────────────┐  │
│  │ GROUPS        4 of 12      ● All changes saved  [New group]│  │
│  ├────────────────────────────────────────────────────────────┤  │
│  │ Daily            2 apps        ↑ ↓  Rename  Delete         │  │
│  │ Bench            2 apps        ↑ ↓  Rename  Delete         │  │
│  │ Reference        1 app         ↑ ↓  Rename  Delete         │  │
│  │ Archive          0 apps        ↑ ↓  Rename  Delete         │  │
│  └────────────────────────────────────────────────────────────┘  │
│  Ungrouped: 1 app · Changes save automatically.                   │
│  ┌────────────────────────────────────────────────────────────┐  │
│  │ APPS                                                       │  │
│  ├────────────────────────────────────────────────────────────┤  │
│  │ DAILY                                    2                  │  │
│  │ HTML Renderer   Daily          ↑ ↓  [Daily        ▾]      │  │
│  │ Scratchpad      Daily          ↑ ↓  [Daily        ▾]      │  │
│  │ UNGROUPED                                1                  │  │
│  │ Host Info       Ungrouped      ↑ ↓  [Ungrouped    ▾]      │  │
│  └────────────────────────────────────────────────────────────┘  │
└──────────────────────────────────────────────────────────────────┘
  status line
```

- Page: `.settings.groups-page` (`max-width: 760px`, same padding rules).
- Lede: `.settings-lede`, one or two sentences, muted, `max-width: 60ch`,
  `margin-bottom: var(--space-4)`.
- Panel: `.settings-card.groups-panel` with padding `0`.
- Panel head: `.settings-card-head.groups-panel-head`, 12/16 padding, bottom
  hairline, `flex-wrap: wrap` so the chip and button drop to a second line on
  narrow screens.
- List: `.groups-list` as an `<ol>` with `role="list"` (the list role restores
  list semantics that `list-style: none` strips in some browsers; there are no
  visible numbers — order is shown by position and the up/down controls).
- Rows: `.group-row`, a two-column grid (`minmax(0, 1fr) auto`), 12/16 padding,
  hairline between rows, row error spanning both columns.
- Page note: `.groups-note.muted` under the panel.
- Apps panel: `.settings-card.apps-panel` with padding `0`, an
  `.apps-panel-head`, and `#apps-body`. It renders app sections in layout order:
  one `.apps-group` per group, then Ungrouped, each with an `.apps-group-head`
  (name + count) and one `.app-row` per app.

### 6.2 Markup

```html
<header class="bar">
  <a class="back-link" href="/settings" aria-label="Back to settings">←</a>
  <h1 class="brand">Apps &amp; groups</h1>
  <span class="grow"></span>
  <button type="button" class="ghost palette-open" data-palette-open
          aria-label="Open the command palette">
    <kbd>Ctrl</kbd><kbd>K</kbd>
  </button>
  {% include "partials/user_menu.html" %}
</header>

<main class="settings groups-page">
  <p class="settings-lede">
    Groups organise the home page. Deleting a group moves its apps to
    Ungrouped — apps are never deleted.
  </p>

  <section class="settings-card groups-panel" aria-labelledby="groups-heading"
           aria-busy="true">
    <div class="settings-card-head groups-panel-head">
      <h2 class="settings-title" id="groups-heading">Groups</h2>
      <span class="groups-count" id="groups-count">— of 12</span>
      <span class="grow"></span>
      <span class="save-chip" id="groups-save" data-state="saved">
        All changes saved
      </span>
      <button type="button" class="primary" id="new-group" disabled>
        New group
      </button>
    </div>

    <div id="groups-body">
      <!-- The module replaces this with one of §6.7's states. -->
      <div class="groups-loading" aria-hidden="true">
        <div class="skeleton-row"></div>
        <div class="skeleton-row"></div>
        <div class="skeleton-row"></div>
        <div class="skeleton-row"></div>
      </div>
      <p class="sr-only" role="status">Loading groups…</p>
    </div>
  </section>

  <p class="groups-note muted" id="groups-note"></p>

  <section class="settings-card apps-panel" aria-labelledby="apps-heading"
           aria-busy="true" data-state="loading">
    <div class="settings-card-head apps-panel-head">
      <h2 class="settings-title" id="apps-heading">Apps</h2>
    </div>
    <div id="apps-body">
      <!-- The module replaces this with the Apps states in §6.7. -->
      <div class="groups-loading" aria-hidden="true">
        <div class="skeleton-row"></div>
        <div class="skeleton-row"></div>
        <div class="skeleton-row"></div>
        <div class="skeleton-row"></div>
      </div>
      <p class="sr-only" role="status">Loading apps…</p>
    </div>
  </section>
</main>
```

Rendered group row:

```html
<ol class="groups-list" role="list">
  <li class="group-row" data-group-id="g-3f9a1c0b7d2e">
    <div class="group-row-main">
      <span class="group-row-name">Daily</span>
      <span class="group-row-count">2 apps</span>
    </div>
    <div class="group-row-actions">
      <button type="button" class="icon-button" data-move="up"
              aria-label="Move group Daily up" disabled>
        <svg …><!-- chevron up --></svg>
      </button>
      <button type="button" class="icon-button" data-move="down"
              aria-label="Move group Daily down">
        <svg …><!-- chevron down --></svg>
      </button>
      <button type="button" class="row-action" data-rename
              aria-label="Rename group Daily">Rename</button>
      <button type="button" class="row-action danger-text" data-delete
              aria-label="Delete group Daily">Delete</button>
    </div>
    <p class="group-row-error" role="alert" id="err-g-3f9a1c0b7d2e" hidden></p>
  </li>
</ol>
```

When a row is renaming, `.group-row-name` is replaced by:

```html
<input class="group-row-input" type="text" maxlength="40"
       value="Daily" aria-label="Group name"
       aria-invalid="false" aria-describedby="err-g-3f9a1c0b7d2e">
```

The error paragraph spans both grid tracks (`grid-column: 1 / -1`) and is
unhidden only on a failed commit.

Rendered app row (inside a `.apps-group`; `data-slug` carries the app):

```html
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
    <button type="button" class="icon-button" data-app-move="up"
            aria-label="Move Scratchpad up">…</button>
    <button type="button" class="icon-button" data-app-move="down"
            aria-label="Move Scratchpad down">…</button>
    <select class="app-row-select" data-app-select aria-label="Group for Scratchpad">
      <option value="">Ungrouped</option>
      <option value="g-3f9a1c0b7d2e" selected>Daily</option>
      <option value="g-7c1d02af93b4">Bench</option>
    </select>
  </div>
</li>
```

The select always lists every group plus `Ungrouped`. When there are no groups
it contains only `Ungrouped` and is disabled. Up/down are disabled at the first
and last row of their section.

### 6.3 Row anatomy

| Part | Class | Spec |
| --- | --- | --- |
| Name | `.group-row-name` | `var(--text-base)`, weight 550, one line, ellipsis, `min-width: 0`. |
| Count | `.group-row-count` | `var(--text-sm)`, `--text-muted`, `1 app` / `0 apps` / `n apps`. |
| Up / down | `.icon-button` | 28×28, 1px border, `--surface`, chevron SVG 12px. Disabled at the first/last row. |
| Rename | `.row-action` | Borderless text button, `--text-muted`, hover `--row-hover` + `--text`. 28px min height. |
| Delete | `.row-action.danger-text` | Same box, `--danger`. Last action, separated by `var(--space-2)` from Rename. |
| Error | `.group-row-error` | `--danger`, `var(--text-sm)`, spans the row. |

The up/down buttons are real `disabled` buttons (not `aria-disabled`) so screen
readers announce the boundary. The group name is repeated in each
`aria-label` because the visible row context is not part of the button's name.

| App row part | Class | Spec |
| --- | --- | --- |
| Icon | `.app-icon` | 20×20, `alt=""`, `flex: 0 0 auto`. |
| Name | `.app-row-name` | `var(--text-base)`, weight 550, wraps anywhere. |
| Current group | `.app-row-group` | `var(--text-sm)`, `--text-muted`, wraps anywhere. |
| Description | `.app-row-desc` | `var(--text-sm)`, `--text-muted`, wraps anywhere. |
| Up / down | `.icon-button` | 28×28, chevron SVG 14px. Disabled at the section's first/last row. |
| Group picker | `.app-row-select` | Native `<select>`, 1px border, `--radius-sm`, `--surface`, `--text-sm`; disabled when no groups exist. |

The app name is repeated in each control's `aria-label` (`Move Scratchpad up`,
`Group for Scratchpad`) because the row is not part of the accessible name.

### 6.4 Actions

| Action | Trigger | Behaviour | Focus after |
| --- | --- | --- | --- |
| Create | `New group` / empty-state CTA | Append a group named with `lowestFreeGroupName` (`Group 1`, `Group 2`, …), render it in rename mode with the text selected, persist. | The new name input. |
| Rename | `Rename` | Swap the name for `.group-row-input`, select the text. `Enter` or blur commits; `Escape` cancels. | Rename button after `Enter`/`Escape`; blur lets focus continue to the next control. The input stays focused on an `Enter` validation error. |
| Move up/down | `↑` / `↓` | Swap with the neighbour, persist, keep the row's action focused. Disabled at the ends. | The same control on the moved row; when it becomes disabled at a boundary, the row's Rename button. |
| Delete | `Delete` | Remove the group; append its apps to `ungrouped` in their current order; persist. Never touches an app. | The next row's Delete button, else the previous row's, else `New group`. |
| Retry load | `Retry` in the load-error state | Re-run both `GET`s. | `New group` after success, or the Retry button again on failure. |
| Move app up/down | App row `↑` / `↓` | Swap with the neighbour inside the app's current section; persist. No-op at a boundary. | The same control on the moved app, else the row's group select when the control became disabled. |
| Move app to a group | App row `<select>` | Move the app to the end of the chosen section (group or Ungrouped); persist. | The group select on the moved app. |

**Why no confirmation.** The delete copy states the consequence and the action
is reversible by recreating the group; a modal would add a second interaction
for a low-risk change. The status line is the receipt:

- `Group 'Daily' deleted — 2 apps moved to Ungrouped.`
- `Group 'Archive' deleted.` (when it held no apps)

### 6.5 Save model

The page uses the same optimistic, single-flight queue as `home.js`. Group and
app mutations share one queue and one chip.

1. A mutation produces a new layout from the current one.
2. The list renders it immediately.
3. If no PUT is in flight, send `PUT /api/settings/portal {layout}`.
4. While one is in flight, the newest pending layout replaces the older pending
   one. Do not queue more than one.
5. On success, adopt the canonical layout from the response as `confirmed`
   (names trimmed; missing apps appended to Ungrouped). Set the chip to
   `All changes saved`.
6. On failure, restore `confirmed`, re-render, set the chip to
   `Could not save — change undone.` (danger) and write the fixed save-error
   message to the status line.
7. `pagehide` sends a keepalive PUT for a pending layout, as `home.js` does.

The chip is **not** a live region. Frequent `Saving…` announcements would be
noise; the status line is the announcement channel for results.

Chip states:

| `data-state` | Text | Dot | When |
| --- | --- | --- | --- |
| `saved` | `All changes saved` | `--success` | After load and after each successful save. |
| `saving` | `Saving…` | `--text-muted` | While a PUT is in flight. |
| `error` | `Could not save — change undone.` | `--danger` | After a failed PUT, until the next successful change. |

### 6.6 Validation

Names are validated client-side before they enter the layout, and the server
re-validates the whole document. Rules (mirroring `backend/layout.py`):

- Trimmed length 1–40.
- No control characters (`U+0000`–`U+001F`, `U+007F`).
- Not `Ungrouped` (case-insensitive; reserved for the trailing section).
- Unique case-insensitively among groups, excluding the group being renamed.

On the groups page a failed commit keeps the input open and shows the error in
the row:

| Condition | Copy |
| --- | --- |
| Empty after trim | `Give the group a name.` |
| Longer than 40 | `Use 40 characters or fewer.` |
| Control character | `Use plain text only.` |
| Reserved | `'Ungrouped' is reserved for the default section.` |
| Duplicate | `Another group is already named 'Daily'.` |

The input gets `aria-invalid="true"` and `aria-describedby` pointing at the
error. The error paragraph has `role="alert"`, so it is announced once.

Home no longer renames groups, so this row-editor is the only rename surface.

A server rejection (for example a duplicate created in another tab) follows the
save failure path: rollback, chip error, and the fixed save-error message in
the status line.

### 6.7 State matrix

The module renders exactly one state into `#groups-body`.

| State | Trigger | Markup | Copy |
| --- | --- | --- | --- |
| Loading | Initial fetch / Retry | `.groups-loading` with four `.skeleton-row`; panel `aria-busy="true"`; chip hidden; New group disabled | `Loading groups…` (sr-only `role="status"`) |
| Load error | `GET` rejects | `.groups-load-error` (`role="alert"`): title, sentence, `Retry` button; panel `aria-busy="false"` | `Could not load apps and groups.` / `The portal did not return the layout.` / `Retry` |
| Empty | `groups.length === 0` | `.groups-empty` with folder icon, title, sentence, `.primary` CTA; the toolbar New group is hidden to avoid a duplicate action | `No groups yet` / `Apps appear in one grid on Home until you create a group.` / `Create a group` |
| Normal | ≥1 group, <12 | `.groups-list` + rows; count `n of 12`; note | `Ungrouped: n apps · Changes save automatically.` |
| Saving | PUT in flight | Normal list, chip `saving` | `Saving…` |
| Save error | PUT rejects | Normal list restored from `confirmed`, chip `error`; status line error tone | `Could not save — change undone.` / `Could not save the layout. Your change was undone.` |
| Validation error | Rename commit fails | Normal list with one row in edit mode + `.group-row-error` | Per §6.6. |
| Max 12 | `groups.length === 12` | Normal list; count `12 of 12`; New group disabled with `aria-describedby="groups-limit"`; `.groups-limit` line under the list | `You've reached the 12-group limit. Delete a group to add another.` |

The empty state's folder icon is a 28px inline SVG, `--text-muted`,
`aria-hidden="true"`.

`#apps-body` renders exactly one of these states:

| State | Trigger | Markup | Copy |
| --- | --- | --- | --- |
| Loading | Initial fetch / Retry | `.groups-loading` with four `.skeleton-row`; apps panel `aria-busy="true"` | `Loading apps…` (sr-only `role="status"`) |
| Load error | Either `GET` rejects | `.groups-load-error` (`role="alert"`): title, sentence, `Retry` button | `Could not load apps and groups.` / `The portal did not return the app list.` / `Retry` |
| Empty registry | `apps.length === 0` | `.groups-empty` with title and sentence | `No apps are registered.` / `Add an app to the portal registry to see it here.` |
| Normal | ≥1 app | `.apps-list` with one `.apps-group` per group plus Ungrouped, each with rows | — |

The Apps panel updates in place on rename and redraws on group create, delete,
and reorder, so
its section heads and pickers always match the Groups panel.

### 6.8 Responsive

| Width | Behaviour |
| --- | --- |
| ≥720px | Page padding 32px. Rows are one line. Panel head is one line. |
| <720px | Page padding 16px. Panel head wraps: title + count on line 1, chip + New group on line 2. |
| <560px | `.group-row-actions` may wrap to a second line; `flex-wrap: wrap` and `justify-content: flex-start`. The name/count keep line 1. The rename input is full width. `.app-row` becomes one column and `.app-row-actions` left-aligned; `.app-row-select` is full width. |
| <400px | Rename and Delete may wrap to two lines inside the actions group; do not shrink the 28px icon buttons. App rows wrap the same way. |

No horizontal scrolling at 320px.

### 6.9 Keyboard

| Key | Where | Action |
| --- | --- | --- |
| `Tab` | page | Back link → palette → user menu → New group → each group row (up, down, Rename, Delete) → each app row (up, down, group select) → status. |
| `Enter` / `Space` | buttons | Activate. |
| `Enter` | rename input | Commit. |
| `Escape` | rename input | Cancel and restore the name; focus the Rename button. |
| `Tab` | rename input | Commits (blur), same as home. |

The up/down buttons keep focus after a move so repeated presses walk the row up
or down.

---

## 7. Home page changes

### 7.1 Header and group heads

The header keeps the brand, palette button, and user menu. There is no section
heading above the grid; groups start directly. Each group head keeps only the
name and count. There are no visible management buttons on the home page: no
`New group`, `Rename`, `Delete`, `.home-more`, or `.app-group-more`.
Right-click and `Shift+F10` open the menu.

```html
<div class="app-group-head">
  <h3 class="app-group-title">Daily</h3>
  <span class="app-group-count muted">2</span>
</div>
```

With no groups the flat grid has no head at all, as before.

`.icon-button` remains in `app.css` because the Apps & groups page uses it for
group and app up/down controls:

```css
.icon-button {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 28px;
  height: 28px;
  padding: 0;
  border: 1px solid var(--border);
  border-radius: var(--radius-sm);
  background: var(--surface);
  color: var(--text-muted);
}
.icon-button:hover { color: var(--text); background: var(--row-hover); }
.icon-button svg { width: 14px; height: 14px; }
```

### 7.2 Removed from home

- `index.html`: no `.home-more`, no `.app-group-more`; `#context-menu` and
  `#context-submenu` are present.
- `home.js`: keeps the menu import, handlers, inline group rename, and group
  create/delete/reorder. Drag/drop, selection, `Alt`+arrow moves, `1`–`9`
  shortcuts, health, and the save queue also remain.
- `home/render.js`: group heads emit only the name and count. `data-index`
  renumbering and card focus restoration remain.
- `home/menu.js`: restored.
- `app.css`: the `.home-more` and `.app-group-more` rules are removed; the
  context-menu rules are present.

### 7.3 Footer status and hint

The footer is one bar: health, the live `#status` region, and the hint. The hint
reads:

```
1–9 open · Ctrl+click selects · drag to arrange
```

While `#status` has text the hint is hidden, so selection and status messages do
not appear twice. The bar wraps at narrow widths.

### 7.4 Selection

Selection is unchanged. Right-click does not change the selection; a selected
card's menu acts on the whole selection, an unselected card's menu acts on that
card only. `Ctrl`/`Cmd`+click toggles, `Shift`+click selects a range, `Space`
toggles the focused card, and `Escape` clears the selection. The status line
announces each change.

---

## 8. Home context menu — restored

### 8.1 Opening and scope

Right-click a card, a group head, or empty `main.home`, or press `Shift+F10` /
the ContextMenu key while a card or group head is focused (otherwise the page
menu opens). The native menu is suppressed inside those targets and kept inside
text fields.

- Card menu: Move to group (submenu), New group…, Select/Deselect.
- Group menu: Rename, Move up, Move down, New group…, Manage groups, Delete.
- Empty-space menu: New group…, Manage groups.
- Right-click never changes the selection. A selected card's menu applies to
  the whole selection, in display order.

The full management surface is `/settings/apps`; the menu is a quick
accelerator. Keyboard navigation uses arrows, `Home`/`End`, `Enter`, `Esc`, and
`Tab`; focus returns to the trigger: the card for a card menu, the group's first
card or head for a group menu, the Apps heading for the page menu, and the
next/previous group's first card or the first app after deleting the last
group.

### 8.2 Removed controls

The visible `.home-more` and `.app-group-more` buttons are not used. The menu is
opened by right-click or `Shift+F10`, so there is no `⋯` affordance and no
duplicate hidden-only path.

---

## 9. Tokens, classes, and CSS

> The Settings classes in this section are historical. The current Settings CSS
> contract is `docs/ui/settings-unified.md` §13.

No new colour, space, radius, or type tokens. New classes and where they live:

| Class | Purpose | Key values |
| --- | --- | --- |
| `.settings-grid` | Hub card grid | `display: grid`, `repeat(auto-fit, minmax(min(320px, 100%), 1fr))`, gap `--space-3` |
| `.settings-card-head` | Card title row | flex, gap `--space-2`, `margin-bottom: var(--space-3)` |
| `.settings-link` | Card action link | `--accent`, `--text-sm`, no underline; hover underline; focus ring |
| `.settings-summary` | Groups summary | margin 0, `--text-base`, weight 550 |
| `.settings-hint` | Helper line | margin `var(--space-1) 0 0`, `--text-sm`, `--text-muted` |
| `.settings-form` | Portal form | flex column, gap `--space-2` |
| `.settings-lede` | Groups intro | muted, `max-width: 60ch`, margin-bottom `--space-4` |
| `.save-chip` | Autosave chip | inline-flex, gap 6px, `--text-sm`, `--text-muted`; dot `::before` 6px |
| `.groups-page` | Groups page width | `max-width: 760px` |
| `.groups-panel` | Panel | padding 0 |
| `.groups-panel-head` | Panel head | 12/16 padding, bottom hairline, `flex-wrap: wrap`, row-gap `--space-2` |
| `.groups-count` | `4 of 12` | `--font-mono`, `--text-sm`, muted |
| `.groups-list` / `.group-row` | List and row | grid `minmax(0,1fr) auto`, 12/16 padding, hairline between rows |
| `.group-row-main` | Name + count | flex, baseline, gap `--space-2`, `min-width: 0` |
| `.group-row-name` | Group name | weight 550, ellipsis |
| `.group-row-count` | App count | `--text-sm`, muted, nowrap |
| `.group-row-actions` | Row buttons | flex, gap `--space-1`, wrap, right-aligned |
| `.row-action` | Text action | padding `--space-1 --space-2`, transparent, muted; hover row-hover + text; `min-height: 28px` |
| `.danger-text` | Delete text colour | `--danger` |
| `.group-row-input` | Rename field | `width: min(240px, 100%)`, 4/8 padding |
| `.group-row-error` | Row validation error | `--danger`, `--text-sm`, `grid-column: 1 / -1` |
| `.groups-empty` / `.groups-empty-title` | Empty block | centered, 32/16 padding; icon 28px muted |
| `.groups-loading` / `.skeleton-row` | Loading | rows 44px, `--row-hover`, margin 8/16, radius-sm |
| `.groups-load-error` | Load error | centered block, `role="alert"` |
| `.groups-note` / `.groups-limit` | Page note / limit | `--text-sm`, muted |
| `.icon-button` | 28px icon button | 1px border, surface, muted; 14px SVG |
| `.apps-panel` / `.apps-panel-head` | Apps panel | padding 0; head 12/16 padding with bottom hairline |
| `.apps-list` | App section stack | flex column, no list markers |
| `.apps-group` / `.apps-group-head` | App section | 12/16 padding; head flex, baseline, name + count |
| `.app-row` | App row | grid `minmax(0,1fr) auto`, 8px vertical padding, hairline between rows |
| `.app-row-main` | Icon + text block | flex row, `--space-2` gap, `min-width: 0` |
| `.app-row-text` | Name, group, description | flex column, `--space-1` gap, `min-width: 0` |
| `.app-row-name` | App name | weight 550, wraps anywhere |
| `.app-row-group` | Current group | `--text-sm`, muted, wraps anywhere |
| `.app-row-desc` | App description | `--text-sm`, muted, wraps anywhere |
| `.app-row-actions` | Row controls | flex, gap `--space-1`, wrap, right-aligned |
| `.app-row-select` | Group picker | native select, 1px border, `--radius-sm`, `--surface`, `--text-sm` |
| `.file-label` | Import label | button box + `:focus-within` ring |

`app.css` placement: the settings/Apps & groups rules in the existing settings
block, next to the group rows. Keep the file's ordering: tokens → shell → home
→ apps → settings → user menu and home context menu.

---

## 10. Accessibility

- **Contrast.** All new text uses `--text`, `--text-muted`, `--danger`,
  `--success`, or `--accent` on `--surface`/`--bg`; the existing token pairings
  meet 4.5:1. No new colour is introduced.
- **Focus.** Every control is a native button, link, input, or select, so the
  global `:focus-visible` ring applies; `.file-label` gets `:focus-within` and
  `.app-row-select` has its own `:focus-visible` ring.
- **Visible affordances.** Every management action is a labelled control in the
  Apps & groups page. The home right-click menu has a keyboard equivalent; no action is hidden-only.
- **Announcements.** Results and errors go to the existing `#status`
  (`role="status"`, `aria-live="polite"`). The save chip is visual only to
  avoid a second, chatty live region. Row validation errors use `role="alert"`
  once.
- **Names.** Group row buttons include the group name; app row controls include
  the app name (`Move Scratchpad up`, `Group for Scratchpad`). The delete
  control's accessible name is `Delete group Daily`.
- **Reduced motion.** The design adds no animation. The existing card lift
  stays disabled under `prefers-reduced-motion`.
- **Touch.** All actions are visible button and select targets; no long-press
  is required.
- **Text zoom.** Rows and section heads wrap; nothing is fixed-height except
  the 28px icon buttons.

---

## 11. Responsive summary

> The Settings rows below are historical; use the responsive table in
> `docs/ui/settings-unified.md` §11.

| Surface | ≥720px | 560–719px | <560px |
| --- | --- | --- | --- |
| Settings hub | 2×2 cards, 32px page padding | 2 columns if 320px fits, else 1 | 1 column, 16px padding |
| Apps & groups page | one-line rows, head on one line | head wraps to two lines; group rows one line | group actions and app rows wrap under the name; rename input and app select full width |
| Home | existing `auto-fill` grid | existing | existing; no management controls |
| Bar | back link, title, palette, user menu | same | user name truncates at 160px as today |

---

## 12. Copy deck

> The hub and Apps & groups entries below are historical. The current copy deck
> is `docs/requirements/settings-unified.md` §8.

**Hub**

| Key | String |
| --- | --- |
| Portal label | `Top-bar title` |
| Portal hint | `Shown in the top bar and in every page title.` |
| Portal button | `Save title` |
| Portal success | `Title saved.` |
| Portal error | `Title must be 1-40 characters` (server copy) |
| Apps & groups link | `Manage apps & groups →` |
| Groups summary (n>0) | `{n} groups · {m} apps` / `1 group · {m} apps` |
| Groups hint | `{u} apps in Ungrouped · 12 groups max` / `1 app in Ungrouped · 12 groups max` |
| Groups empty summary | `No groups yet` |
| Groups empty hint | `All {m} apps appear in one grid on Home.` |
| Groups limit hint | `{u} apps in Ungrouped · limit reached` |
| Data sentence | `One JSON file holds every app's settings. Export it before an upgrade; import it to restore.` |
| Export | `Export settings` |
| Import | `Import settings` |
| Data hint | `Import replaces all settings. There is no merge.` |
| About | `Version`, `Apps`, `Data directory` |

**Apps & groups subpage**

| Key | String |
| --- | --- |
| Title | `Apps & groups` |
| Lede | `Groups organise the home page. Deleting a group moves its apps to Ungrouped — apps are never deleted.` |
| Count | `{n} of 12` |
| Chip saved | `All changes saved` |
| Chip saving | `Saving…` |
| Chip error | `Could not save — change undone.` |
| New group | `New group` |
| Empty title | `No groups yet` |
| Empty body | `Apps appear in one grid on Home until you create a group.` |
| Empty CTA | `Create a group` |
| Count singular | `1 app` |
| Count plural | `{n} apps` |
| Count zero | `0 apps` |
| Note | `Ungrouped: {u} apps · Changes save automatically.` |
| Note singular | `Ungrouped: 1 app · Changes save automatically.` |
| Limit | `You've reached the 12-group limit. Delete a group to add another.` |
| Loading (sr-only) | `Loading groups…` |
| Load error title | `Could not load apps and groups.` |
| Load error body | `The portal did not return the layout.` |
| Retry | `Retry` |
| Validation empty | `Give the group a name.` |
| Validation long | `Use 40 characters or fewer.` |
| Validation control | `Use plain text only.` |
| Validation reserved | `'Ungrouped' is reserved for the default section.` |
| Validation duplicate | `Another group is already named '{name}'.` |
| Saved: create | `Group '{name}' created.` |
| Saved: rename | `Group renamed to '{name}'.` |
| Saved: delete | `Group '{name}' deleted — {n} apps moved to Ungrouped.` |
| Saved: delete empty | `Group '{name}' deleted.` |
| Saved: reorder | `Group '{name}' moved up.` / `Group '{name}' moved down.` |
| Save failure | `Could not save the layout. Your change was undone.` |
| Apps heading | `Apps` |
| Apps loading (sr-only) | `Loading apps…` |
| Apps load error title | `Could not load apps and groups.` |
| Apps load error body | `The portal did not return the app list.` |
| Apps empty title | `No apps are registered.` |
| Apps empty body | `Add an app to the portal registry to see it here.` |
| App up/down label | `Move {app} up` / `Move {app} down` |
| App group label | `Group for {app}` |
| App status: move up/down | `{app} moved up.` / `{app} moved down.` |
| App status: move to group | `Moved {app} to '{name}'.` (or `Ungrouped`) |

**Home**

| Key | String |
| --- | --- |
| Status: selection | `{app} selected, {n} selected` / `{app} deselected, {n} selected` |
| Status: save success | `Layout saved.` |
| Status: save failure | `Could not save the layout. Your change was undone.` |
| Footer hint | `1–9 open · Ctrl+click selects · drag to arrange` |

---

## 13. API dependency

Two existing read endpoints are used. No new endpoint is added.

### `GET /api/settings/portal` — auth

Used by `/settings/groups` to load the canonical layout. Returns the same
`portal` object as the `PUT`.

```json
{
  "ok": true,
  "data": {
    "portal": {
      "title": "Web Tools",
      "layout": {
        "groups": [
          { "id": "g-3f9a1c0b7d2e", "name": "Daily", "apps": ["scratchpad", "host-info"] }
        ],
        "ungrouped": ["html-render"]
      }
    }
  }
}
```

- 200 with the normalised canonical layout (names trimmed, missing apps appended
  to `ungrouped`).
- 401 JSON when unauthenticated.
- No other fields. The Groups panel needs ids, names, and counts; the Apps panel
  needs the slug membership and order.

### `GET /api/apps` — auth

Used by `/settings/groups` to render app names and icons. Returns the registry
in display order as `{ "apps": [{ "slug", "name", "description", "url",
"icon_url" }, …] }`. The page only reads `slug`, `name`, `description`, and
`icon_url`; it does not need to fetch each app page.

Writes use `PUT /api/settings/portal` with `{ "layout": … }`, unchanged. The
strict validation rules in `docs/contracts/api.md` still apply; the page
validates locally first so a 400 should only come from a concurrent edit.

If the team prefers server rendering, the page can embed the layout and skip
the Loading state; every other part of this spec is unchanged. D7 is the chosen
path because the brief requires real loading and load-error states.

---

## 14. Handoff checklist

> The hub and Apps & groups subpage items below are retired. Use the checklist
> in `docs/ui/settings-unified.md` §16.

**Hub**

- [ ] `settings.html` uses the standard bar (back link, title, palette, user
      menu); the standalone `Log out` button is removed.
- [ ] Four `.settings-card`s in `.settings-grid`: Portal title, Apps & groups,
      Data, About.
- [ ] Portal form: label, input, hint, inline error, one `.primary`.
- [ ] Apps & groups card: summary, hint, `Manage apps & groups →`; empty and
      limit variants.
- [ ] Data card: Export button, Import `.file-label` with a real button box and
      focus-within ring.
- [ ] About card unchanged in content.
- [ ] `.settings` is 960px max, centered, 16/32px padding.

**Apps & groups subpage**

- [ ] Route `/settings/groups` with the same auth redirects as `/settings`.
- [ ] `GET /api/settings/portal` and `GET /api/apps` load in parallel.
- [ ] Page title and heading are `Apps & groups`; back link to `/settings`.
- [ ] Groups panel: skeleton → rows; `aria-busy` toggles; row name, count,
      up/down, Rename, Delete; error row.
- [ ] Apps panel: loading, load-error/Retry, empty-registry, normal.
- [ ] App sections in layout order: each group (name + count), then Ungrouped.
- [ ] App row: name, current group, up/down within the section, group select.
- [ ] Create, rename (Enter/blur/Escape), delete, group reorder all work.
- [ ] App up/down and group select work; select moves to the end of the target.
- [ ] `focusAppAction(slug, selector)` restores focus after each app action.
- [ ] Apps panel updates in place on rename and redraws when a group is created,
      deleted, or reordered (`renderAll()`).
- [ ] Autosave chip: saved / saving / error; shared single-flight queue;
      rollback.
- [ ] Validation messages per §6.6; `aria-invalid`, `aria-describedby`.
- [ ] Empty, loading, load-error, save-error, validation, max-12 states.
- [ ] Focus management per §6.4.

**Home**

- [ ] No `.home-more` or `.app-group-more` in `index.html`.
- [ ] `#context-menu` and `#context-submenu` are present; `home/menu.js` is
      imported and served.
- [ ] `home.js` keeps drag/drop, selection, `Alt`+arrow moves, `1`–`9`,
      health, the save queue, and the menu commands.
- [ ] Group heads show only name and count; card indexes and focus restore
      remain.
- [ ] Footer hint reads `Right-click or Shift+F10 for group actions · 1–9 open · Ctrl+click selects · drag to arrange`.
- [ ] Dotted `⋯` styles are removed; `.icon-button` stays.

**Verification**

- [ ] Light and dark at 320 / 560 / 720 / 960 / 1440px.
- [ ] Keyboard-only pass: every management control on the subpage, focus
      restored after each action.
- [ ] Screen-reader pass: row control names, states, status messages.
- [ ] Contrast check on the chip and danger text.
- [ ] No visible management buttons on home; right-click and `Shift+F10` open the menu.
- [ ] No layout write when nothing changed (use `equals`).
- [ ] 12-group limit enforced client-side and by the server.

---

## 15. Mockup map

`docs/design/settings-redesign.html` is the visual source of truth. Open it in a
browser.

| Control | Shows |
| --- | --- |
| Tabs `Home` / `Settings` / `Apps & groups` | The three screens. |
| Theme toggle | Light and dark token sets. |
| `Group state` (Apps & groups) | `Normal`, `Empty`, `Loading`, `Rename error`, `Save error`, `Load error`, `Max 12`. |
| Home | The grid with drag/selection affordances and no management controls. |
| Apps & groups | The Groups panel and the Apps panel with section heads and app rows. |

The mockup is self-contained: one HTML file, one `<style>` block, one `<script>`
block, no network requests. Sample data uses six apps so the four groups and the
selection story are visible; the real registry is three.
