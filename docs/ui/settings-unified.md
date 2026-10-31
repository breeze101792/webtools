# Unified Settings — interface design

> **Update — split into two subpages.** The single long Settings page was
> rejected. Settings now has one shared shell and two subpages:
>
> | URL | Content |
> | --- | --- |
> | `/settings` | **302 redirect** to `/settings/general` after the auth checks. |
> | `/settings/general` | Portal title, Data, and About. |
> | `/settings/apps` | Apps & groups: the Groups panel and the Apps panel. |
> | `/settings/groups` | **302 redirect** to `/settings/apps` after the auth checks. |
>
> Both subpages share the bar and a secondary tab nav:
> `General` → `/settings/general`, `Apps & groups` → `/settings/apps`. The
> current tab carries `aria-current="page"` and the active style. §5 defines the
> shell. There is no in-page anchor nav and no sticky in-page nav.
>
> The component, state, save-model, copy, and accessibility detail below still
> applies. Read "one page" as "the shared Settings shell" and apply each section
> to the subpage that contains it.

Status: ready for implementation.

- Implements: `docs/requirements/settings-unified.md` (behavior, states, copy).
- Supersedes: `docs/ui/settings-redesign.md` §5–§6 (the four-card hub and the
  `/settings/groups` subpage).
- Reference mockup: `docs/design/settings-unified.html`.
- Tokens: `docs/ui/tokens.md`. This design adds **no** color, space, radius, or
  type token.
- Related: `docs/ui/pages.md`, `docs/ui/components.md`,
  `docs/contracts/api.md`.

This document is the source of truth for how the Settings shell and its two
subpages look and feel. The requirements document wins on behavior, state transitions, copy, and
acceptance criteria. This document wins on layout, spacing, type, component
markup, and CSS. If the two ever disagree, fix the documents rather than invent a
third answer.

---

## 1. Design intent

Settings is a management surface, not a dashboard. The design reads as one calm
shell with two focused subpages:

- a shared bar and a full-width secondary tab bar;
- a centered 960px column on each subpage;
- a section heading with a hairline rule that runs to the edge of the column, so
  the eye finds each section without a colored banner;
- flat surface cards only where content needs containment;
- one accent-filled primary per section, never more;
- local feedback where the user acted, one global receipt bar for everything
  else.

The page should feel like the same product as the home grid: the same 14px body
type, the same muted secondary text, the same hairlines, the same blue accent,
and the same 6/10px radii. It should not feel like a generic settings template.

Three deliberate upgrades over the old hub:

1. **One column instead of a 2×2 card grid.** A long management page reads down,
   not across.
2. **A shared tab bar instead of one long page.** The two subpages split the
   title/backup tasks from the heavier app-management task.
3. **Panel heads tinted with `--surface-2`.** The head of the Groups and Apps
   panels separates from the rows without adding another border or shadow.

---

## 2. Design decisions

| # | Decision | Why |
| --- | --- | --- |
| S1 | **One 960px column at every width.** The old `.settings-grid` is removed. | The page is a sequence of tasks, not a dashboard. A grid would make the long Apps & groups section compete with three short cards. |
| S2 | **The secondary nav is a full-bleed tab bar directly under the bar**, not a sidebar, not floating pills, and not sticky inside the content. | The bar already anchors the page. Each subpage is short enough that the tabs do not need to follow the scroll. Two tabs make the split explicit and each tab can show `aria-current`. |
| S3 | **Section `h2` is sentence case, 14px, weight 550, followed by a hairline rule.** Panel `h3` stays 12.5px uppercase muted. | The heading hierarchy is visible without a new type size. The rule gives structure and lets the autosave chip sit on the heading line. |
| S4 | **Surfaces are flat.** No shadow, no gradient, no nested card. | The old hub used shadowless cards already. Stacking a card inside a card would read as an accident on a management page. |
| S5 | **Primary actions are scoped per subpage.** `Save title` is the General primary. `New group` or `Create a group` is the Apps & groups primary; the two are never visible together. Data actions stay neutral. | General still contains two independent forms. A single global primary would make Data look like the main action and make the title save look secondary. |
| S6 | **The autosave chip lives in the Apps & groups section head**, not in the Groups panel head. | Groups and Apps changes write the same layout. The state belongs to the whole section. |
| S7 | **Two feedback scales.** Title state line and layout chip report locally; the global `#status` bar reports receipts and Data results. | A user looking at one section never has to guess whether the other section saved. |
| S8 | **Every target on this page is at least 44×44px.** Buttons keep a 36px visible box; inputs and selects are 44px tall; the header's 28px controls gain an invisible hit ring. | The project accessibility requirement is explicit. The visible controls stay close to the product's compact scale, and the hit areas meet 44px. |
| S9 | **Static skeletons, no animation.** | The requirements forbid new motion. A pulsing skeleton would be the only animated thing on the page. |

Rejected:

- a left in-page sidebar;
- in-page anchor navigation or scrollspy;
- an accordion or tabs inside a subpage;
- a floating save bar;
- a modal for group deletion;
- a Save button for groups or apps;
- autosave for the title;
- nested cards, colored section banners, or a second accent color;
- drag-to-reorder on Settings.

---

## 3. Tokens, type, and spacing

### 3.1 Color

Only existing tokens. No new color is introduced.

| Token | Where it appears |
| --- | --- |
| `--bg` | Page background, subnav band, title input background |
| `--surface` | Cards, panels, buttons, chip fill, status bar |
| `--surface-2` | Panel heads, limit line |
| `--border` | Card and panel borders, all hairlines, nav bottom border |
| `--text` | Body copy, h2, names, dirty/saving title state |
| `--text-muted` | Labels, hints, counts, lede, panel titles, saved chip |
| `--accent` / `--accent-fg` | Primary buttons (`Save title`, `New group`, `Create a group`), and active-tab text |
| `--danger` | Inline errors, `Not saved.`, Delete, load-error icon, error chip, error status |
| `--success` | Saved chip dot only |
| `--row-hover` | Button hover, tab hover, row-action hover |
| `--focus-ring` | Every focus outline |
| `--shadow` | **Not used on this page.** |

`--accent-soft` is used only for the active tab background. `--row-selected` and
`--border-strong` are not used by Settings.

### 3.2 Type

No new size. Four levels, all from the existing scale:

| Element | Size / weight / treatment |
| --- | --- |
| Page `h1` (bar) | `--text-base`, `--weight-medium`, `letter-spacing: 0.02em` (existing `.brand`) |
| Section `h2` | `--text-base`, `--weight-medium`, sentence case, `letter-spacing: 0.01em` |
| Panel `h3` | `--text-sm`, `--weight-medium`, uppercase, `letter-spacing: 0.06em`, `--text-muted` |
| App-section `h4` | `--text-sm`, `--weight-medium`, uppercase, `letter-spacing: 0.06em`, `--text-muted` (existing `.app-group-title`) |
| Body and names | `--text-base` |
| Labels, hints, counts, nav links, state lines, descriptions | `--text-sm` |
| Numeric facts (`3 of 12`, version, path) | `--font-mono`, `--text-sm` |

The `h2` is deliberately **not** uppercase. Uppercase is the panel-level voice
(`GROUPS`, `APPS`) and the home group voice. Using it for section headings too
would flatten the hierarchy.

### 3.3 Space and radius

| Use | Value |
| --- | --- |
| Page padding | `--space-4` (16px); `calc(var(--space-4) * 2)` (32px) at ≥720px |
| Column max width | `960px` |
| Section gap | `calc(var(--space-4) * 2)` (32px) |
| Heading to card | `--space-3` (12px) |
| Card padding | `--space-4` (16px) |
| Panel head padding | `--space-2` `--space-4` (8px 16px) |
| Panel row padding | `--space-3` `--space-4` (12px 16px) |
| App row padding | `--space-2` 0 (8px 0) |
| Card / panel radius | `--radius-md` (10px) |
| Controls / inputs | `--radius-sm` (6px) |
| Gap between adjacent controls | `--space-2` (8px) minimum, so 44px hit rings never overlap |

---

## 4. Page frame

### 4.1 Shell

Both subpages use the signed-in shell exactly as the requirements describe:

```html
<header class="bar">
  <a class="back-link" href="/" aria-label="Back to all apps">←</a>
  <h1 class="brand">Settings</h1>
  <span class="grow"></span>
  <button class="ghost palette-open" data-palette-open
          aria-label="Open the command palette"><kbd>Ctrl</kbd><kbd>K</kbd></button>
  {% include "partials/user_menu.html" %}
</header>

<nav class="settings-subnav" aria-label="Settings pages">
  <div class="settings-subnav-inner">
    <a href="/settings/general" aria-current="page">General</a>
    <a href="/settings/apps">Apps &amp; groups</a>
  </div>
</nav>

<main class="settings">…</main>
```

- No app icon on Settings.
- No standalone Log out button. Log out stays in the user menu.
- The body carries `page-settings` (alongside the existing `app-page`) and scopes
  the 44px hit-area rules to this page.
- Document title: `Settings — {brand}`.
- One `h1` total; section headings are `h2`.
- The secondary nav is outside `main.settings`, directly under the bar.

### 4.2 Scroll model

The existing shell has the right model, and this design uses it:

```
body (flex column, 100% height)
├── header.bar              fixed 52px, never scrolls
├── nav.settings-subnav     fixed height, never scrolls
├── main.settings           flex: 1; overflow-y: auto; the scroll container
│   └── .settings-body      page padding
│       └── .settings-column max 960px, centered
└── p#status                always-visible bottom bar, outside main, hidden while empty
```

The global status line stays at the bottom of the viewport while the subpage
scrolls. Screen readers announce it regardless of scroll position.

### 4.3 Width and padding

```css
.settings {
  flex: 1 1 auto;
  width: 100%;
  overflow-y: auto;
  padding: 0;
}

.settings-body {
  padding: var(--space-4);
}

@media (min-width: 720px) {
  .settings-body {
    padding: calc(var(--space-4) * 2);
  }
}

.settings-column {
  width: 100%;
  max-width: 960px;
  margin-inline: auto;
}
```

`main` has no padding, and `.settings-body` supplies the page padding and keeps
the 960px column centered.

### 4.4 Page diagram

```
┌ bar ───────────────────────────────────────────────────────────────┐
│ ←  Settings                                  [Ctrl K]  [user ▾]     │
├ subnav ────────────────────────────────────────────────────────────┤
│ [General]  Apps & groups                                           │
├ main.settings (scrolls) ───────────────────────────────────────────┤
│ General:                                                           │
│   Portal title ───────────────────────────────────────────────────  │
│   ┌ card ─────────────────────────────────────────────────────────┐ │
│   │ Top-bar title                                                 │ │
│   │ [ Bench Tools                    ] [Save title]   Title saved.│ │
│   │ Shown in the top bar and in every page title.                 │ │
│   └───────────────────────────────────────────────────────────────┘ │
│   Data ────────────────────────────────────────────────────────────  │
│   ┌ card ─────────────────────────────────────────────────────────┐ │
│   │ One JSON file holds every app's settings…                     │ │
│   │ [Export settings]  [Import settings]                          │ │
│   │ Import replaces all settings. There is no merge.              │ │
│   └───────────────────────────────────────────────────────────────┘ │
│   About ───────────────────────────────────────────────────────────  │
│   ┌ card ─────────────────────────────────────────────────────────┐ │
│   │ Version 0.2.0   Apps 3   Data directory /home/…/webtools/data │ │
│   └───────────────────────────────────────────────────────────────┘ │
├ status ─────────────────────────────────────────────────────────────┤
└────────────────────────────────────────────────────────────────────┘
```

```
┌ bar ───────────────────────────────────────────────────────────────┐
│ ←  Settings                                  [Ctrl K]  [user ▾]     │
├ subnav ────────────────────────────────────────────────────────────┤
│ General  [Apps & groups]                                           │
├ main.settings (scrolls) ───────────────────────────────────────────┤
│ Apps & groups ────────────────────────────── ● All changes saved    │
│ Groups organise the home page. Deleting a group moves its apps to   │
│ Ungrouped — apps are never deleted. Changes save automatically.     │
│ ┌ GROUPS   3 of 12                                    [New group] ┐ │
│ │ Daily            2 apps            ↑ ↓   Rename   Delete        │ │
│ │ Reference        1 app             ↑ ↓   Rename   Delete        │ │
│ │ Archive          0 apps            ↑ ↓   Rename   Delete        │ │
│ └─────────────────────────────────────────────────────────────────┘ │
│ ┌ APPS ───────────────────────────────────────────────────────────┐ │
│ │ DAILY                                                    2      │ │
│ │ HTML Renderer   Daily · List files, open one.   ↑ ↓ [Daily  ▾]  │ │
│ │ Scratchpad      Daily · One autosaving note.    ↑ ↓ [Daily  ▾]  │ │
│ │ REFERENCE                                                1      │ │
│ │ Host Info       Reference · Read-only host facts. ↑ ↓ [Ref…  ▾] │ │
│ │ ARCHIVE                                                  0      │ │
│ │ UNGROUPED                                                0      │ │
│ └─────────────────────────────────────────────────────────────────┘ │
├ status ─────────────────────────────────────────────────────────────┤
└────────────────────────────────────────────────────────────────────┘
```

Only one of the two panels is shown in the sketch's Apps card as a full listing;
the real panel lists every group, including empty ones.

---

## 5. Secondary navigation

### 5.1 Markup

```html
<nav class="settings-subnav" aria-label="Settings pages">
  <div class="settings-subnav-inner">
    <a href="/settings/general" aria-current="page">General</a>
    <a href="/settings/apps">Apps &amp; groups</a>
  </div>
</nav>
```

The nav is between the bar and `main.settings`. It is not inside `main` or the
960px column.

### 5.2 Spec

| Property | Value |
| --- | --- |
| Position | Static, directly under the bar, outside `main` |
| Band height | 44px links plus a 1px bottom border |
| Band background | `--bg`, opaque; no transparency, no blur |
| Band border | `1px solid var(--border)` bottom only |
| Inner wrapper | `.settings-subnav-inner`: 960px column + inline padding, centered |
| Inner padding | `0 var(--space-4)`; `0 calc(var(--space-4) * 2)` at ≥720px |
| Links | 2 tabs: `General`, `Apps & groups` |
| Link box | `min-height: 44px`, `padding: 0 var(--space-3)`, `--radius-sm` |
| Link text | `--text-sm`, `--text-muted`; no underline |
| Hover | `--row-hover` background, `--text` text |
| Focus | 2px `--focus-ring` outline, 2px offset |
| Active | `aria-current="page"`, `--accent-soft` background, `--accent` text, `--weight-medium` |
| Mobile (<720px) | Static; links wrap when needed; the band never takes a fixed slice of the viewport |

```css
.settings-subnav {
  flex: 0 0 auto;
  width: 100%;
  background: var(--bg);
  border-bottom: 1px solid var(--border);
}

.settings-subnav-inner {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: var(--space-1);
  width: 100%;
  max-width: calc(960px + var(--space-4) * 2);
  margin-inline: auto;
  padding: 0 var(--space-4);
}

.settings-subnav a {
  display: inline-flex;
  align-items: center;
  min-height: 44px;
  padding: 0 var(--space-3);
  border-radius: var(--radius-sm);
  color: var(--text-muted);
  font-size: var(--text-sm);
  text-decoration: none;
}

.settings-subnav a:hover {
  background: var(--row-hover);
  color: var(--text);
}

.settings-subnav a:focus-visible {
  outline: 2px solid var(--focus-ring);
  outline-offset: 2px;
}

.settings-subnav a[aria-current="page"] {
  background: var(--accent-soft);
  color: var(--accent);
  font-weight: var(--weight-medium);
}

@media (min-width: 720px) {
  .settings-subnav-inner {
    max-width: calc(960px + var(--space-4) * 4);
    padding: 0 calc(var(--space-4) * 2);
  }
}
```

### 5.3 Responsive behavior

- **≥720px:** one row, two tabs, 32px inline padding on `.settings-subnav-inner`.
- **560–719px:** one row, 16px inline padding on `.settings-subnav-inner`.
- **<560px:** the tabs may wrap to two rows. Link padding stays `--space-3`; do
  not shrink the 44px hit height.
- **320px:** no horizontal scroll.

---

## 6. Section anatomy

Every section follows the same three-part rhythm.

### 6.1 Heading row

```html
<div class="settings-section-head">
  <h2 class="settings-heading" id="portal-heading">Portal title</h2>
  <span class="settings-section-rule" aria-hidden="true"></span>
  <!-- Apps & groups only: -->
  <span class="save-chip" id="layout-save" data-state="saved">All changes saved</span>
</div>
```

- `h2` is 14px, weight 550, `--text`, sentence case, nowrap.
- The rule is a 1px `--border` line, `flex: 1 1 auto`, `min-width: var(--space-4)`.
  It is decorative and `aria-hidden`.
- The chip is an optional last child, used only by Apps & groups.
- The row may wrap; when it does, the rule never creates a second line by itself.

```css
.settings-section-head {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: var(--space-2) var(--space-3);
  min-height: 24px;
  margin-bottom: var(--space-3);
}

.settings-heading {
  margin: 0;
  color: var(--text);
  font-size: var(--text-base);
  font-weight: var(--weight-medium);
  letter-spacing: 0.01em;
  white-space: nowrap;
}

.settings-section-rule {
  flex: 1 1 auto;
  min-width: var(--space-4);
  height: 1px;
  background: var(--border);
}
```

### 6.2 Cards and panels

```css
.settings-card {
  background: var(--surface);
  border: 1px solid var(--border);
  border-radius: var(--radius-md);
}

.settings-card--pad {
  padding: var(--space-4);
}

.settings-panel {
  padding: 0;
  overflow: hidden; /* keeps the tinted head inside the radius */
  background: var(--surface);
  border: 1px solid var(--border);
  border-radius: var(--radius-md);
}

.panel-head {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: var(--space-2) var(--space-3);
  padding: var(--space-2) var(--space-4);
  background: var(--surface-2);
  border-bottom: 1px solid var(--border);
}

.panel-title {
  margin: 0;
  color: var(--text-muted);
  font-size: var(--text-sm);
  font-weight: var(--weight-medium);
  letter-spacing: 0.06em;
  text-transform: uppercase;
}

.panel-count {
  color: var(--text-muted);
  font-family: var(--font-mono);
  font-size: var(--text-sm);
}
```

Portal title, Data, and About use `.settings-card.settings-card--pad`. Apps &
groups uses two `.settings-panel`s inside the ready state. No card contains
another card.

Section spacing:

```css
.settings-section {
  margin-top: calc(var(--space-4) * 2);
  scroll-margin-top: calc(var(--space-4) * 4);
}
```

`.settings-body` supplies 16px (or 32px at ≥720px) above the first section, so
the first section has no extra top margin. Sections after it use the 32px gap:

```css
.settings-section:first-child {
  margin-top: 0;
}
```

---

## 7. Portal title

### 7.1 Markup

```html
<section class="settings-section" id="portal" aria-labelledby="portal-heading">
  <div class="settings-section-head">
    <h2 class="settings-heading" id="portal-heading">Portal title</h2>
    <span class="settings-section-rule" aria-hidden="true"></span>
  </div>

  <div class="settings-card settings-card--pad">
    <form class="title-form" id="portal-form" autocomplete="off" novalidate>
      <label class="title-label" for="portal-title">Top-bar title</label>

      <div class="title-row">
        <input class="title-input" id="portal-title" type="text"
               maxlength="{{ max_brand_len }}" value="{{ brand }}" required
               aria-describedby="portal-hint portal-state portal-error">
        <button class="primary" type="submit" id="portal-save" disabled>
          Save title
        </button>
        <p class="title-state" id="portal-state"
           role="status" aria-live="polite"></p>
      </div>

      <p class="field-error" id="portal-error" role="alert" hidden></p>
      <p class="title-hint" id="portal-hint">
        Shown in the top bar and in every page title.
      </p>
    </form>
  </div>
</section>
```

### 7.2 Layout

- Card padding is 16px.
- The label sits above the control, 12.5px muted.
- The input grows up to **420px**, not to the full 960px. A 960px title field
  would look like a headline editor, which it is not.
- `Save title` sits immediately after the input.
- The state line sits after the button on the same row. It has a reserved
  `min-height: 1.45em` so the row does not jump when the text appears.
- The error line sits under the row, above the helper.
- The helper stays under everything, 12.5px muted.

```css
.title-form {
  display: flex;
  flex-direction: column;
  gap: var(--space-2);
}

.title-label {
  color: var(--text-muted);
  font-size: var(--text-sm);
}

.title-row {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: var(--space-2);
}

.title-input {
  flex: 1 1 260px;
  max-width: 420px;
  min-height: 44px;
  padding: 0 var(--space-3);
  border: 1px solid var(--border);
  border-radius: var(--radius-sm);
  background: var(--bg);
  color: var(--text);
  font: inherit;
  font-size: var(--text-base);
}

.title-input[aria-invalid="true"] {
  border-color: var(--danger);
}

.title-state {
  margin: 0;
  min-height: 1.45em;
  color: var(--text-muted);
  font-size: var(--text-sm);
}

.title-state[data-state="dirty"],
.title-state[data-state="saving"] {
  color: var(--text);
}

.title-state[data-state="error"] {
  color: var(--danger);
}

.title-hint {
  margin: 0;
  color: var(--text-muted);
  font-size: var(--text-sm);
}

.field-error {
  margin: 0;
  color: var(--danger);
  font-size: var(--text-sm);
}

.field-error[hidden] {
  display: none;
}
```

### 7.3 States

| State | `data-state` | State line | Save button | Input |
| --- | --- | --- | --- | --- |
| Pristine | none | empty | disabled | equals saved title |
| Dirty | `dirty` | `Unsaved changes` | enabled | differs |
| Saving | `saving` | `Saving…` | disabled, `aria-busy="true"` | current typed value |
| Saved | `saved` | `Title saved.` | disabled | canonical title |
| Failed | `error` | `Not saved.` | enabled | typed value kept |

- The helper, state line, and error are all referenced by
  `aria-describedby="portal-hint portal-state portal-error"`.
- `aria-invalid="true"` is set only while an error is visible.
- On a validation failure, focus stays in the input.
- The error line is `role="alert"`; the state line is a polite status region.
- The button gets `aria-busy="true"` only while saving.
- `novalidate` is required so the in-page error, not a browser bubble, is the
  validation surface. The input may keep `required` for semantics.

### 7.4 Responsive

- **≥560px:** one row: input, button, state. The input maxes at 420px.
- **<560px:** the input takes a full row (`flex-basis: 100%`, `max-width: none`).
  The button and state follow on the next row; the state may wrap below the
  button.
- **320px:** the button stays at its natural width. Do not make it full-width
  unless it is the only control on its line.

---

## 8. Apps & groups

### 8.1 Section header

```html
<section class="settings-section" id="apps" aria-labelledby="apps-groups-heading">
  <div class="settings-section-head">
    <h2 class="settings-heading" id="apps-groups-heading">Apps &amp; groups</h2>
    <span class="settings-section-rule" aria-hidden="true"></span>
    <span class="save-chip" id="layout-save" data-state="saved" hidden>
      All changes saved
    </span>
  </div>

  <p class="settings-lede">
    Groups organise the home page. Deleting a group moves its apps to
    Ungrouped — apps are never deleted. Changes save automatically.
  </p>

  <p class="sr-only" id="layout-announcer" role="status"
     aria-live="polite" aria-atomic="true"></p>

  <div class="apps-groups" id="apps-groups-body" data-state="loading">
    …
  </div>
</section>
```

The server-rendered loading state renders the chip with `hidden`; the ready state
removes it. The load-error state keeps it hidden.

The lede is 14px muted, `max-width: 64ch`. It is the only paragraph between the
heading and the state container.

```css
.settings-lede {
  margin: 0 0 var(--space-4);
  max-width: 64ch;
  color: var(--text-muted);
  font-size: var(--text-base);
  line-height: 1.5;
}
```

### 8.2 Save chip

```html
<span class="save-chip" id="layout-save" data-state="saved">
  All changes saved
</span>
```

| `data-state` | Text | Dot | Text color |
| --- | --- | --- | --- |
| `saved` | `All changes saved` | `--success` | `--text-muted` |
| `saving` | `Saving…` | `--text-muted` | `--text-muted` |
| `error` | `Could not save — change undone.` | `--danger` | `--danger` |

```css
.save-chip {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  height: calc(var(--space-4) + var(--space-2)); /* 24px */
  padding: 0 var(--space-2);
  border: 1px solid var(--border);
  border-radius: var(--radius-sm);
  background: var(--surface);
  color: var(--text-muted);
  font-size: var(--text-sm);
  white-space: nowrap;
}

.save-chip::before {
  content: "";
  width: 6px;
  height: 6px;
  border-radius: 50%;
  background: var(--success);
}

.save-chip[data-state="saving"]::before {
  background: var(--text-muted);
}

.save-chip[data-state="error"] {
  color: var(--danger);
}

.save-chip[data-state="error"]::before {
  background: var(--danger);
}

.save-chip[hidden] {
  display: none;
}
```

The chip is a small tag with a dot because it is status, not a control. It is never focusable.
It is hidden with the `hidden` attribute during loading and load error. It is not
a live region. The visually hidden `#layout-announcer` announces only
`All changes saved.` when the autosave queue drains successfully.

### 8.3 State container

`#apps-groups-body` renders exactly one of three states. Do not render a partial
panel.

#### Loading

```html
<div class="settings-panel settings-loading" aria-busy="true">
  <div class="skeleton-row"></div>
  <div class="skeleton-row"></div>
  <div class="skeleton-row"></div>
  <div class="skeleton-row"></div>
  <div class="skeleton-row"></div>
  <p class="sr-only" role="status">Loading apps and groups…</p>
</div>
```

- Five static skeleton rows, 44px tall, `--row-hover`, 8px vertical margin,
  `--radius-sm`; widths vary (100%, 92%, 96%, 88%, 94%) by `:nth-child` so the
  block does not look like a table.
- The chip is hidden. No `New group` is visible or focusable; the ready panels
  are hidden.
- `aria-busy="true"` on the loading block.

```css
.settings-loading {
  padding: var(--space-2) var(--space-4);
}

.skeleton-row {
  height: 44px;
  margin: var(--space-2) 0;
  border-radius: var(--radius-sm);
  background: var(--row-hover);
}

.skeleton-row:nth-child(2) { width: 92%; }
.skeleton-row:nth-child(3) { width: 96%; }
.skeleton-row:nth-child(4) { width: 88%; }
.skeleton-row:nth-child(5) { width: 94%; }
```

#### Load error

```html
<div class="settings-panel settings-load-error" role="alert">
  <svg class="settings-empty-icon" aria-hidden="true">…</svg>
  <p class="settings-empty-title">Could not load apps and groups.</p>
  <p class="settings-empty-text">
    The portal did not return its app list or layout.
  </p>
  <button type="button" id="apps-groups-retry">Retry</button>
</div>
```

- One alert block, no Groups or Apps panel.
- The icon is a 28px warning circle in `--danger`, stroke `currentColor`.
- Title 14px/550, body 12.5px muted, Retry a neutral 36px button.
- The chip is hidden.
- Centered, padding 32px 16px.

```css
.settings-load-error {
  padding: calc(var(--space-4) * 2) var(--space-4);
  text-align: center;
}

.settings-load-error .settings-empty-icon {
  color: var(--danger);
}
```

#### Ready

The ready state contains the two panels, stacked with `--space-3` (12px) between
them:

```html
<div class="apps-groups-ready">
  <section class="settings-panel" id="groups-panel" aria-labelledby="groups-heading">
    …
  </section>
  <section class="settings-panel" id="apps-panel" aria-labelledby="apps-heading">
    …
  </section>
</div>
```

```css
.apps-groups-ready {
  display: flex;
  flex-direction: column;
  gap: var(--space-3);
}
```

### 8.4 Groups panel

```html
<section class="settings-panel" id="groups-panel" aria-labelledby="groups-heading">
  <div class="panel-head">
    <h3 class="panel-title" id="groups-heading">Groups</h3>
    <span class="panel-count" id="groups-count">3 of 12</span>
    <span class="grow"></span>
    <button class="primary" type="button" id="new-group">New group</button>
  </div>

  <div id="groups-body">
    <ol class="groups-list" id="groups-list" role="list">
      …
    </ol>

    <div class="settings-empty" id="groups-empty" hidden>
      <svg class="settings-empty-icon" aria-hidden="true">…</svg>
      <p class="settings-empty-title">No groups yet</p>
      <p class="settings-empty-text">
        Apps appear in one grid on Home until you create a group.
      </p>
      <button class="primary" type="button" id="create-group">Create a group</button>
    </div>

    <p class="panel-limit" id="groups-limit" hidden>
      You've reached the 12-group limit. Delete a group to add another.
    </p>
  </div>
</section>
```

- The panel head is 52px tall: 8px padding, 36px controls. Background
  `--surface-2`, bottom hairline.
- `Groups` is an `h3`. The count is mono. `New group` is the section's primary.
- The count text uses `MAX_LAYOUT_GROUPS` (`3 of 12`, `0 of 12`, `12 of 12`);
  never a literal 12.
- At the limit, `New group` is a real `disabled` button with
  `aria-describedby="groups-limit"`; the limit line is visible. Rows remain
  operable.
- With zero groups, `New group` is hidden and the empty block's
  `Create a group` is the only primary. They are never visible together.
- The limit line is an inset note at the bottom of the panel:
  12.5px muted, `--surface-2`, top hairline, 12px 16px padding.

```css
.panel-limit {
  margin: 0;
  padding: var(--space-3) var(--space-4);
  border-top: 1px solid var(--border);
  background: var(--surface-2);
  color: var(--text-muted);
  font-size: var(--text-sm);
}
```

### 8.5 Group rows

```html
<ol class="groups-list" role="list">
  <li class="group-row" data-group-id="g-3f9a1c0b7d2e">
    <div class="group-row-main">
      <span class="group-row-name">Daily</span>
      <span class="group-row-count">2 apps</span>
    </div>
    <div class="group-row-actions">
      <button type="button" class="icon-button" data-move="up"
              aria-label="Move group Daily up" disabled>…</button>
      <button type="button" class="icon-button" data-move="down"
              aria-label="Move group Daily down">…</button>
      <button type="button" class="row-action" data-rename
              aria-label="Rename group Daily">Rename</button>
      <button type="button" class="row-action danger-text" data-delete
              aria-label="Delete group Daily">Delete</button>
    </div>
    <p class="group-row-error" role="alert"
       id="err-g-3f9a1c0b7d2e" hidden></p>
  </li>
</ol>
```

| Part | Class | Spec |
| --- | --- | --- |
| Row | `.group-row` | grid `minmax(0, 1fr) auto`, `align-items: center`, gap 4px 12px, padding 12px 16px, hairline top between rows |
| Name | `.group-row-name` | 14px, 550, one line, ellipsis, `min-width: 0` |
| Count | `.group-row-count` | 12.5px, `--text-muted`, nowrap; `0 apps` / `1 app` / `n apps` |
| Actions | `.group-row-actions` | flex, wrap, justify end, gap 8px |
| Up / down | `.icon-button` | 36×36 visible, 1px border, `--surface`, muted 16px chevron; 44px hit ring; disabled at the ends |
| Rename | `.row-action` | borderless text button, 36px high, muted; hover `--row-hover` + `--text` |
| Delete | `.row-action.danger-text` | same box, `--danger` |
| Error | `.group-row-error` | `--danger`, 12.5px, `grid-column: 1 / -1` |

Renaming:

```html
<li class="group-row is-renaming" …>
  <div class="group-row-main">
    <input class="group-row-input" type="text" value="Daily"
           aria-label="Group name" aria-invalid="false"
           aria-describedby="err-g-3f9a1c0b7d2e">
    <span class="group-row-count">2 apps</span>
  </div>
  …
</li>
```

- The input replaces the name; the count stays visible.
- The input is 44px high, `width: min(260px, 100%)`, `--bg` background.
- On an invalid commit, the input keeps focus and `aria-invalid="true"`, its
  border turns `--danger`, and the row error is unhidden.
- On Escape, the name is restored, no request is sent, and focus returns to
  `Rename`.

```css
.group-row-input {
  display: none;
  width: min(260px, 100%);
  min-height: 44px;
  padding: 0 var(--space-2);
}

.group-row.is-renaming .group-row-name {
  display: none;
}

.group-row.is-renaming .group-row-input {
  display: block;
}

.group-row.is-renaming .group-row-input[aria-invalid="true"] {
  border-color: var(--danger);
}
```

### 8.6 Empty groups

```html
<div class="settings-empty" id="groups-empty">
  <svg class="settings-empty-icon" aria-hidden="true">…</svg>
  <p class="settings-empty-title">No groups yet</p>
  <p class="settings-empty-text">
    Apps appear in one grid on Home until you create a group.
  </p>
  <button class="primary" type="button">Create a group</button>
</div>
```

- Centered, 32px 16px padding.
- Folder icon 28px, `--text-muted`, stroke `currentColor`.
- Title 14px/550, body 12.5px muted and `max-width: 44ch`.
- The CTA is the only primary in the section while the empty state is shown.

```css
.settings-empty {
  padding: calc(var(--space-4) * 2) var(--space-4);
  text-align: center;
}

.settings-empty-icon {
  width: 28px;
  height: 28px;
  margin-bottom: var(--space-2);
  color: var(--text-muted);
  fill: none;
  stroke: currentColor;
  stroke-width: 1.5;
  stroke-linecap: round;
  stroke-linejoin: round;
}

.settings-empty-title {
  margin: 0;
  font-size: var(--text-base);
  font-weight: var(--weight-medium);
}

.settings-empty-text {
  max-width: 44ch;
  margin: var(--space-1) auto var(--space-3);
  color: var(--text-muted);
  font-size: var(--text-sm);
}
```

### 8.7 Apps panel

```html
<section class="settings-panel" id="apps-panel" aria-labelledby="apps-heading">
  <div class="panel-head">
    <h3 class="panel-title" id="apps-heading">Apps</h3>
  </div>
  <div id="apps-body">
    …
  </div>
</section>
```

The Apps panel head holds only the `h3`; the count belongs to each app section.

Every app section has an `h4` — the group name, or `Ungrouped` — plus a count. The
h4 uses the existing `.app-group-title` voice: 12.5px, 550, uppercase, muted.
Empty groups still render the head with a count of 0 and no rows.

```html
<section class="apps-group" data-group-id="g-3f9a1c0b7d2e">
  <div class="apps-group-head">
    <h4 class="app-group-title">Daily</h4>
    <span class="app-group-count">2</span>
  </div>
  <ul class="apps-list">
    <li class="app-row" data-slug="html-render">…</li>
  </ul>
</section>
```

```css
.apps-group {
  padding: var(--space-3) var(--space-4);
}

.apps-group + .apps-group {
  border-top: 1px solid var(--border);
}

.apps-group-head {
  display: flex;
  align-items: baseline;
  gap: var(--space-2);
  margin-bottom: var(--space-2);
}

.apps-list {
  list-style: none;
  margin: 0;
  padding: 0;
}
```

### 8.8 App rows

```html
<li class="app-row" data-slug="html-render">
  <div class="app-row-main">
    <img class="app-icon" src="/static/img/apps/html-render.svg" alt=""
         width="20" height="20">
    <span class="app-row-text">
      <span class="app-row-name">HTML Renderer</span>
      <span class="app-row-meta">
        <span class="app-row-group">Daily</span>
        <span class="app-row-dot" aria-hidden="true">·</span>
        <span class="app-row-desc">List files, open one.</span>
      </span>
    </span>
  </div>
  <div class="app-row-actions">
    <button type="button" class="icon-button" data-app-move="up"
            aria-label="Move HTML Renderer up" disabled>…</button>
    <button type="button" class="icon-button" data-app-move="down"
            aria-label="Move HTML Renderer down">…</button>
    <select class="app-row-select" data-app-select
            aria-label="Group for HTML Renderer">
      <option value="">Ungrouped</option>
      <option value="g-3f9a1c0b7d2e" selected>Daily</option>
      <option value="g-7c1d02af93b4">Reference</option>
      <option value="g-90ee0a7c31f2">Archive</option>
    </select>
  </div>
</li>
```

| Part | Class | Spec |
| --- | --- | --- |
| Row | `.app-row` | grid `minmax(0, 1fr) auto`, align center, gap 4px 12px, padding 8px 0, hairline top between rows |
| Main | `.app-row-main` | flex, align start, gap 8px, `min-width: 0` |
| Icon | `.app-icon` | 20×20, `alt=""`, flex 0 |
| Text | `.app-row-text` | flex column, gap 4px, `min-width: 0` |
| Name | `.app-row-name` | 14px, 550, wraps anywhere |
| Meta | `.app-row-meta` | flex wrap, gap 2px 6px, 12.5px |
| Current group | `.app-row-group` | 12.5px, `--text`, 550; wraps anywhere |
| Separator | `.app-row-dot` | `--text-muted`, `aria-hidden` |
| Description | `.app-row-desc` | 12.5px, `--text-muted`; wraps anywhere |
| Actions | `.app-row-actions` | flex, wrap, align center, justify end, gap 8px |
| Select | `.app-row-select` | native select, 44px high, 1px border, `--radius-sm`, `--surface`, 12.5px; disabled when no groups |

The group label is deliberately stronger than the description: it is the fact
the user is changing, while the description is context. The select is the
control; the label is the current value.

```css
.app-row {
  display: grid;
  grid-template-columns: minmax(0, 1fr) auto;
  align-items: center;
  gap: var(--space-1) var(--space-3);
  padding: var(--space-2) 0;
}

.app-row + .app-row {
  border-top: 1px solid var(--border);
}

.app-row-meta {
  display: flex;
  flex-wrap: wrap;
  align-items: baseline;
  gap: 2px 6px;
  font-size: var(--text-sm);
}

.app-row-group {
  color: var(--text);
  font-weight: var(--weight-medium);
  overflow-wrap: anywhere;
}

.app-row-desc,
.app-row-dot {
  color: var(--text-muted);
}

.app-row-select {
  height: 44px;
  max-width: 100%;
  padding: 0 var(--space-2);
  border: 1px solid var(--border);
  border-radius: var(--radius-sm);
  background: var(--surface);
  color: var(--text);
  font-family: inherit;
  font-size: var(--text-sm);
}
```

### 8.9 Empty registry

```html
<div class="settings-empty" id="apps-empty">
  <p class="settings-empty-title">No apps are registered.</p>
  <p class="settings-empty-text">
    Add an app to the portal registry to see it here.
  </p>
</div>
```

Groups still render. No CTA. This is a code/config condition, not something the
page can fix.

### 8.10 Zero groups

The ready state with zero groups:

- Groups panel: count `0 of 12`, empty block, `Create a group`; the toolbar
  `New group` is not in the rendered state.
- Apps panel: one `Ungrouped` section with every app in registry order; each
  select contains only `Ungrouped` and is disabled.
- The autosave chip still shows the normal save state.

### 8.11 At the 12-group limit

- Count: `12 of 12`.
- `New group` is `disabled` with `aria-describedby="groups-limit"`.
- The limit line is visible at the bottom of the Groups panel.
- Group rows stay fully operable.
- The Apps panel lists 12 groups plus Ungrouped, including empty sections.

### 8.12 Focus and feedback

- Focus order follows the requirements §9.2. This design adds no focusable
  element.
- The chip is not focusable and not a live region.
- `#layout-announcer` is visually hidden and announces
  `All changes saved.` only after the queue drains.
- Save failures put `Could not save. Your change was undone.` in the global
  status with `data-tone="error"`, and focus returns to the equivalent action on
  the restored row.
- Group and app reorder, rename, delete, and move are native buttons and a native
  select. Nothing on this page requires drag, right-click, or a pointer.

---

## 9. Data

### 9.1 Markup

```html
<section class="settings-section" id="data" aria-labelledby="data-heading">
  <div class="settings-section-head">
    <h2 class="settings-heading" id="data-heading">Data</h2>
    <span class="settings-section-rule" aria-hidden="true"></span>
  </div>

  <div class="settings-card settings-card--pad">
    <p class="settings-copy">
      One JSON file holds every app's settings. Export it before an upgrade;
      import it to restore.
    </p>

    <div class="settings-actions">
      <button type="button" id="export-button">Export settings</button>
      <label class="file-label">
        Import settings
        <input id="import-input" type="file" accept="application/json,.json"
               class="sr-only">
      </label>
    </div>

    <p class="settings-hint">
      <strong>Import replaces all settings.</strong> There is no merge.
    </p>
  </div>
</section>
```

### 9.2 Spec

- Sentence: 14px `--text`, `max-width: 68ch`, margin 0.
- Actions: flex row, wrap, gap 8px, margin-top 12px.
- Both controls are neutral (not `.primary`).
- The import control is a `<label>` with a real button box, not a bare text
  label. It gets a `:focus-within` ring because the actual focus lands on the
  hidden file input.
- The helper sits 8px below the actions. `Import replaces all settings.` is
  `--text` at weight 550; `There is no merge.` stays muted. The sentence text is
  unchanged.
- Exporting and importing are disabled with the native `disabled` attribute and
  the existing 50% opacity. Do not add a spinner.
- While a title save or layout PUT is in flight, Export and Import are disabled.
  During an import, the title Save, New group, every layout control, Export, and
  Import are disabled. The file label dims with the disabled input.
- Results appear only in the global status line.

```css
.settings-copy {
  max-width: 68ch;
  margin: 0;
  color: var(--text);
  font-size: var(--text-base);
}

.settings-actions {
  display: flex;
  flex-wrap: wrap;
  gap: var(--space-2);
  margin-top: var(--space-3);
}

.settings-hint {
  margin: var(--space-2) 0 0;
  color: var(--text-muted);
  font-size: var(--text-sm);
}

.settings-hint strong {
  color: var(--text);
  font-weight: var(--weight-medium);
}

.file-label {
  display: inline-flex;
  align-items: center;
  min-height: 36px;
  padding: 0 var(--space-3);
  border: 1px solid var(--border);
  border-radius: var(--radius-sm);
  background: var(--surface);
  color: var(--text);
  font-size: var(--text-sm);
  cursor: pointer;
  position: relative;
}

.file-label:hover {
  background: var(--row-hover);
}

.file-label:focus-within {
  outline: 2px solid var(--focus-ring);
  outline-offset: 2px;
}
```

### 9.3 Responsive

- Export and Import stay on one row while they fit.
- Below 400px they may wrap; each keeps its natural width and its 44px hit area.
- The helper never truncates; it wraps under the buttons.

---

## 10. About

### 10.1 Markup

```html
<section class="settings-section" id="about" aria-labelledby="about-heading">
  <div class="settings-section-head">
    <h2 class="settings-heading" id="about-heading">About</h2>
    <span class="settings-section-rule" aria-hidden="true"></span>
  </div>

  <div class="settings-card settings-card--pad">
    <dl class="about-list">
      <div class="about-row">
        <dt>Version</dt><dd>0.2.0</dd>
      </div>
      <div class="about-row">
        <dt>Apps</dt><dd>3</dd>
      </div>
      <div class="about-row">
        <dt>Data directory</dt>
        <dd>/home/shaowu/projects/webapp/webtools/data</dd>
      </div>
    </dl>
  </div>
</section>
```

### 10.2 Spec

- Definition rows, not a grid of equal cards.
- Label column `minmax(120px, 180px)`; value column `1fr`.
- Labels 12.5px muted; values mono 12.5px.
- A hairline separates rows; 8px block padding.
- The path wraps anywhere; it must never cause horizontal scroll.
- No controls.

```css
.about-list {
  margin: 0;
}

.about-row {
  display: grid;
  grid-template-columns: minmax(120px, 180px) 1fr;
  gap: var(--space-3);
  padding: var(--space-2) 0;
}

.about-row + .about-row {
  border-top: 1px solid var(--border);
}

.about-row dt {
  color: var(--text-muted);
  font-size: var(--text-sm);
}

.about-row dd {
  margin: 0;
  font-family: var(--font-mono);
  font-size: var(--text-sm);
  overflow-wrap: anywhere;
}
```

At <560px the row becomes one column: label above value, 2px gap.

---

## 11. Responsive summary

| Surface | ≥720px | 560–719px | <560px | 320px |
| --- | --- | --- | --- | --- |
| Page padding | 32px | 16px | 16px | 16px |
| Column | 960px max, centered | fluid | fluid | fluid |
| Section gap | 32px | 32px | 32px | 32px |
| Subnav | one row, 32px padding | one row, 16px padding | wraps if needed | wraps, two rows |
| Section head | heading + rule + chip on one line | same, chip may wrap | same | heading + rule, chip may wrap |
| Title form | input + button + state | input may keep 260px basis | input full row, button + state below | same |
| Panel head | title, count, New group on one line | one line; wraps when it does not fit | same | same |
| Group row | one line | one line | name line, actions line | name line, actions wrap |
| App row | one line | one line | one column, actions left, select full width | same |
| Data actions | one row | one row | wrap if needed | wrap if needed |
| About | two columns | two columns | one column | one column |
| Bar | 52px, user name up to 160px | same | user name truncates | user name 72px, no overflow |

Rules:

- No horizontal scrolling at 320px.
- Group names ellipsize; app names and the data directory wrap anywhere.
- The subnav wraps; it never gets a horizontal scrollbar.
- Do not shrink the 44px hit areas at narrow widths.

---

## 12. Accessibility

### 12.1 Headings and landmarks

- Exactly one `h1`: `Settings`, in the bar, on both subpages.
- General has three `h2`s: `Portal title`, `Data`, `About`. Apps & groups has
  one `h2`: `Apps & groups`.
- Two `h3`s inside Apps & groups: `Groups`, `Apps`.
- One `h4` per app section: the group name or `Ungrouped`.
- Landmarks: `header`, one `nav` (`Settings pages`), one `main`, sections
  labelled by their headings, and the global status region.
- No heading level is skipped.

### 12.2 Target size

Every interactive target is at least 44×44px. Visible boxes may be smaller.

| Target | Visible box | Hit area |
| --- | --- | --- |
| Back link, bar buttons | 28×28 / natural | 44×44 via `::after { inset: -8px }`; bar control gaps are at least 8px so rings meet without overlap |
| Nav links | 44px tall | 44px tall, natural width ≥44px |
| Title input | 44px tall | the input box |
| `Save title` | 36px tall | 44px via `::after { inset: -4px }` |
| `New group` / `Create a group` | 36px tall | 44px via the same ring |
| Up / down | 36×36 | 44×44 via the same ring |
| `Rename` / `Delete` | 36px tall | 44px tall via the same ring; natural width |
| Group rename input | 44px tall | the input box |
| App group select | 44px tall | the select box |
| `Export settings` / `Import settings` | 36px tall | 44px via the same ring |

Adjacent controls are separated by at least `--space-2` (8px), so a 4px ring on
each side meets exactly and never overlaps. The file label's ring is the label
box; the hidden input receives the keyboard focus.

```css
.page-settings .bar .back-link,
.page-settings .bar button,
.page-settings .settings button,
.page-settings .settings .file-label {
  position: relative;
}

.page-settings .bar .back-link::after,
.page-settings .bar button::after {
  content: "";
  position: absolute;
  inset: -8px;
}

.page-settings .settings button::after,
.page-settings .settings .file-label::after {
  content: "";
  position: absolute;
  inset: -4px;
}
```

### 12.3 Focus

- Every focusable element is native and gets
  `outline: 2px solid var(--focus-ring); outline-offset: 2px`.
- The import label shows the ring through `:focus-within`.
- The subnav is outside the scroll container, so it never covers a focused
  control.
- The chip and the hidden announcer are not focusable.

### 12.4 Live regions

Three channels, no duplicate announcements:

1. **Global `#status`** — polite, outside `main`, always at the bottom. Action
   receipts, save failures, and Data results. A failure overwrites a stale
   success receipt.
2. **`#layout-announcer`** — visually hidden, polite, atomic. Only
   `All changes saved.` after the autosave queue drains. It never announces
   `Saving…`, failures, or the initial load. Clear its text when a new save
   starts so the identical sentence is a fresh mutation and announces again.
3. **Title state line** — polite. `Unsaved changes`, `Saving…`, `Title saved.`,
   `Not saved.` The title error is `role="alert"` and is announced once.

The visible chip is **not** a live region. The load error and row errors are
alerts. The chip mirrors state visually.

### 12.5 Contrast and zoom

- All text uses `--text`, `--text-muted`, `--danger`, `--accent-fg`, or
  `--success` on the existing surfaces. No new pairing is introduced.
- The saved chip's dot is reinforced by the text `All changes saved`; the error
  chip's dot is reinforced by its text. Color is never the only signal.
- Text zoom and 320px width must reflow without clipping. The layout wraps; no
  fixed-height row except the controls themselves.
- No new animation; reduced-motion behavior is unchanged.

---

## 13. CSS contract

### 13.1 New classes

| Class | Purpose | Key values |
| --- | --- | --- |
| `.page-settings` | Body scope for 44px hit areas | no visual |
| `.settings-subnav` | Full-bleed secondary tab bar | `--bg`, bottom border |
| `.settings-subnav-inner` | 960px-aligned tab row | flex, wrap, `max-width: calc(960px + padding)`, centered, 16/32px inline padding |
| `.settings-subnav a` | Tab link | 44px min height, `--radius-sm`, muted text; hover, focus, and `[aria-current="page"]` active style |
| `.settings-body` | Page padding under the subnav | `padding: 16px; 32px at ≥720px` |
| `.settings-column` | 960px content column | `max-width: 960px; margin-inline: auto` |
| `.settings-section` | Section rhythm | `margin-top` 32px |
| `.settings-section-head` | h2 + rule + optional chip | flex, wrap, 8/12 gap, 12px bottom margin |
| `.settings-heading` | Section h2 | 14px, 550, sentence case, nowrap |
| `.settings-section-rule` | Hairline rule | 1px `--border`, flex 1, min 16px |
| `.settings-panel` | Groups and Apps surface | card + `padding: 0; overflow: hidden` |
| `.panel-head` | Tinted panel head | `--surface-2`, 8/16 padding, bottom hairline |
| `.panel-title` | Panel h3 | 12.5px, 550, uppercase, muted, 0.06em |
| `.panel-count` | `3 of 12` | mono 12.5px muted |
| `.apps-groups-ready` | Two-panel stack | flex column, 12px gap |
| `.settings-loading` | Skeleton container | 8/16 padding |
| `.settings-load-error` | Load error block | centered, 32/16 padding, alert |
| `.settings-empty` | Empty block | centered, 32/16 padding |
| `.settings-empty-icon` | Empty/error icon | 28px, currentColor stroke |
| `.settings-empty-title` | Empty/error title | 14px, 550 |
| `.settings-empty-text` | Empty/error body | 12.5px muted, 44ch max |
| `.panel-limit` | Limit line | `--surface-2`, top hairline, 12/16 padding |
| `.title-form` | Title form | flex column, 8px gap |
| `.title-label` | Title label | 12.5px muted |
| `.title-row` | Input + button + state | flex, wrap, 8px gap |
| `.title-input` | Title field | 44px high, max 420px, `--bg` |
| `.title-state` | Title state line | 12.5px, reserved height, state colors |
| `.title-hint` | Title helper | 12.5px muted |
| `.field-error` | Inline field error | `--danger`, 12.5px, hidden by default |
| `.app-row-meta` | Group · description line | flex wrap, 12.5px |
| `.app-row-group` | Current group in a row | `--text`, 550, 12.5px |
| `.app-row-dot` | Separator | muted, `aria-hidden` |
| `.about-list` | About definition list | margin 0 |
| `.about-row` | About row | grid `minmax(120px, 180px) 1fr`, 8px block padding, hairline |
| `.settings-copy` | Data sentence | 14px, 68ch max |

### 13.2 Retained classes

| Class | Note |
| --- | --- |
| `.settings-card` | Surface, border, `--radius-md`; add `.settings-card--pad` for padded cards |
| `.settings-lede` | Updated to 14px, 64ch |
| `.settings-hint` | 12.5px muted |
| `.settings-actions` | flex, wrap, 8px gap, 12px top margin |
| `.file-label` | Button box + focus-within ring |
| `.save-chip` | 24px chip; moved to the section head; hidden during load/error |
| `.groups-list`, `.group-row`, `.group-row-main`, `.group-row-name`, `.group-row-count`, `.group-row-actions`, `.group-row-input`, `.group-row-error`, `.row-action`, `.danger-text` | Row components retained; padding is now the same on both subpages |
| `.icon-button` | 36×36 on Settings (44px hit), 16px chevron |
| `.apps-group`, `.apps-group-head`, `.apps-list`, `.app-row`, `.app-row-main`, `.app-icon`, `.app-row-text`, `.app-row-name`, `.app-row-desc`, `.app-row-actions`, `.app-row-select` | Retained |
| `.app-group-title`, `.app-group-count` | Retained for `h4` app-section heads |
| `.skeleton-row` | Retained, static |
| `.status`, `.status[data-tone="error"]` | Retained shell status |
| `.sr-only`, `.grow` | Retained |

### 13.3 Removed from Settings

Remove these rules once nothing references them:

- `.settings-grid`, `.settings-card-head`, `.settings-title`,
  `.settings-link`, `.settings-summary`;
- `.settings.groups-page`, `.groups-page`;
- `.groups-panel`, `.groups-panel-head`, `.groups-count`;
- `.groups-note`, `.groups-limit`;
- `.groups-empty`, `.groups-empty-title`, `.groups-load-error`,
  `.groups-load-error-title`, `.groups-loading`;
- `.apps-panel`, `.apps-panel-head`.

The row and app-row classes stay. `.icon-button` stays because the Settings rows
use it; it is resized to 36px in the Settings block. The home page keeps its
28px icon buttons.

### 13.4 Placement in `app.css`

Keep the file order: tokens → shell → home → apps → settings → user menu and
context menu.

Inside the settings block:

1. page, nav, column, section, heading, rule;
2. card and panel;
3. title form;
4. state container, loading, error, empty;
5. groups panel and rows;
6. apps panel and rows;
7. limit line;
8. data and about;
9. responsive overrides.

Target-size rules are page-scoped under `.page-settings`, not on the global
button rules, so the home page and app pages keep their compact controls.

Any block that is toggled with the `hidden` attribute and whose class sets a
`display` value needs an explicit rule. Add once in the settings block:

```css
.page-settings [hidden] {
  display: none !important;
}
```

---

## 14. Implementation notes

### 14.1 Template

`frontend/templates/settings_base.html` extends `base.html` directly, sets
`body_class` to `app-page page-settings`, and renders:

1. the standard bar (back link, `h1 Settings`, palette, user menu);
2. `nav.settings-subnav` with the two tab links and the current one marked;
3. `main.settings` with `.settings-body > .settings-column`;
4. a `settings_content` block.

`settings_general.html` extends the base and supplies the Portal title, Data, and
About sections plus `/static/js/settings/general.js`.
`settings_apps.html` extends the base and supplies the Apps & groups section plus
`/static/js/settings/apps.js`.

The `/settings/general` route supplies `brand`, `version`, `app_count`, and
`data_dir`. `/settings/apps` supplies no layout data; the client loads it. The
client reads the group limit from `home/layout.js`.

`maxlength` and the title copy use `MAX_BRAND_LEN`; the group count and limit use
`MAX_LAYOUT_GROUPS` (and its client mirror). Do not add literal 12 or 40 values.

### 14.2 IDs and data attributes

| Hook | Use |
| --- | --- |
| `#portal-form`, `#portal-title`, `#portal-save`, `#portal-state`, `#portal-error`, `#portal-hint` | Title form |
| `#apps`, `#apps-groups-heading` | Apps & groups section |
| `#layout-save` | The one autosave chip |
| `#layout-announcer` | Visually hidden success announcer |
| `#apps-groups-body[data-state="loading|error|ready"]` | The one state container |
| `#apps-groups-retry` | Retry button |
| `#groups-panel`, `#groups-heading`, `#groups-count`, `#new-group`, `#groups-body`, `#groups-list`, `#groups-empty`, `#groups-limit` | Groups panel |
| `#apps-panel`, `#apps-heading`, `#apps-body` | Apps panel |
| `#export-button`, `#import-input` | Data actions |
| `#status` | Global status (shell) |

The chip's `data-state` values are exactly `saved`, `saving`, `error`. The state
container's `data-state` values are exactly `loading`, `error`, `ready`.

### 14.3 Behavior ownership

Behavior is specified in `docs/requirements/settings-unified.md` §6–§9. The
implementer must preserve:

- the optimistic, single-flight layout queue with rollback and canonical
  adoption;
- the explicit title save;
- `pagehide` keepalive for a pending layout;
- import exclusivity;
- focus restoration;
- the 401 redirect through `request()`;
- the exact copy in the requirements' copy deck.

This design adds no request, no endpoint, and no validation rule.

### 14.4 Removals

- `frontend/templates/groups.html` and `frontend/templates/settings.html`.
- The `groups.html` render branch in `backend/blueprints/pages.py`; replace it
  with the 302 alias to `/settings/apps` after the auth checks.
- `groups.js` and `settings/index.js` as page entries; the split entry modules
  are `settings/general.js` and `settings/apps.js`.
- The hub summary card and `Manage apps & groups →` link.
- `#groups-note` and the `Ungrouped: … Changes save automatically.` copy.
- The old 2×2 `.settings-grid` and its unused CSS.
- Any link that uses `/settings/groups` as a destination. The home page's
  **Manage groups** action goes to `/settings/apps`; the alias remains for
  bookmarks.

### 14.5 Constraints

- No inline `<script>`; no `style=` attributes; the CSP is unchanged.
- `textContent` only for dynamic data; no `innerHTML`.
- No new color, space, radius, or type token.
- No new animation.
- The nav is a real `<nav>`; the headings are real heading elements; the state
  container is a plain element with `data-state`, not a custom widget.

### 14.6 Documentation follow-through

This is a design handoff. The behavior docs still describe the retired subpage.
The implementer must update them in the same change:

- `docs/contracts/api.md`: `/settings` redirects to `/settings/general` and
  `/settings/groups` redirects to `/settings/apps`; `/settings/general` supplies
  `brand`, `version`, `app_count`, and `data_dir`, not the layout.
- `docs/architecture/overview.md` and `docs/architecture/modules/frontend.md`:
  remove the old subpage and `groups.js` entries; `settings/general.js` owns the
  title save and export/import, and `settings/apps.js` owns the layout queue.
  Update the route table to show both subpages and the redirects.
- `docs/testing/test-plan.md`: replace the one-page assertions with the redirect
  and two-subpage tests in `docs/requirements/settings-unified.md` §10.4.

---

## 15. Copy

Use `docs/requirements/settings-unified.md` §8 as the complete copy deck. This
design adds no copy. The visible labels introduced or confirmed here are:

| Where | Text |
| --- | --- |
| Subnav | `General`, `Apps & groups` |
| Section headings | General: `Portal title`, `Data`, `About`. Apps & groups: `Apps & groups`. |
| Panel headings | `Groups`, `Apps` |
| Title | `Top-bar title`, `Save title`, `Shown in the top bar and in every page title.` |
| Groups | `New group`, `Create a group`, `No groups yet`, `0 apps`, `1 app`, `n apps` |
| Apps | `Ungrouped`, app names, descriptions |
| Data | `Export settings`, `Import settings`, `Import replaces all settings. There is no merge.` |
| About | `Version`, `Apps`, `Data directory` |
| Load error | `Could not load apps and groups.`, `The portal did not return its app list or layout.`, `Retry` |

Do not paraphrase the state or validation copy; it is in the requirements.

---

## 16. Handoff checklist

- [ ] `settings_base.html` uses `page-settings`, the standard bar, the shared
      subnav, and no standalone logout.
- [ ] General renders `#portal`, `#data`, `#about`; Apps & groups renders `#apps`.
- [ ] Subnav is outside `main`, labelled `Settings pages`, with General and Apps &
      groups links; the current one has `aria-current="page"` and the active
      style.
- [ ] `main.settings` is one 960px column with 16/32px padding; no grid.
- [ ] Section heads use h2 + hairline rule; Apps & groups adds the chip.
- [ ] Title card uses the exact IDs and `aria-describedby`; Save is disabled
      while pristine; state and error render correctly.
- [ ] Apps & groups state container renders loading, one error alert with Retry,
      or the two panels. No partial panels.
- [ ] Loading hides the chip and has no New group; skeleton rows are static.
- [ ] Groups panel: h3, `n of 12`, New group, rows, empty block, limit line.
- [ ] Apps panel: h3; app sections use h4; app rows show icon, name, current
      group, description, up/down, and the group select.
- [ ] The chip is a 24px tag in the section head; hidden during loading and error;
      not a live region.
- [ ] `#layout-announcer` announces only `All changes saved.`
- [ ] Data card: neutral Export and Import, real button box on the file label,
      bold lead on the helper.
- [ ] About card: definition rows, mono values, path wraps anywhere.
- [ ] 44px targets on every control; 8px gaps; focus rings visible.
- [ ] 320px has no horizontal scroll; nav wraps; group rows and app rows reflow.
- [ ] Old hub/subpage markup, CSS, template, and module entry are removed.
- [ ] Home's Manage groups action points to `/settings/apps`.
- [ ] No inline script or style; CSP unchanged; tests updated per requirements
      §10.4.

---

## 17. What to avoid

- A 2×2 card grid or any multi-column section layout.
- A left sidebar, in-page anchor nav, or an accordion inside a subpage.
- Scrollspy or an underline that implies an in-page current section. The tab bar
  is the only current-page indicator.
- A card inside a card, or a panel inside a card.
- A colored section banner, gradient, shadow, or new accent.
- A Save button for groups or apps; autosave for the title.
- A confirmation dialog for deleting a group.
- Drag-to-reorder on Settings.
- A toast for every save; a second live region beside the chip.
- Full-width 960px title inputs at desktop.
- Icon-only row actions without accessible names.
- Shrinking hit areas below 44px on mobile.
- The old `Manage apps & groups →` link, the `{n} groups · {m} apps` summary, or
  the `Ungrouped: … Changes save automatically.` note.
- Reusing `.settings-title` for the new section h2; it is the panel voice.
