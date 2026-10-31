# Time Zones — interface design

Status: ready for implementation.
Implements: `docs/requirements/timezone-app.md` (behavior, time model, copy,
states, acceptance criteria).
Tokens: `docs/ui/tokens.md`. This design adds no colour, type, radius, or shadow
token.
Reference mockup: `docs/design/timezone.html`.
Related: `docs/ui/pages.md`, `docs/ui/components.md`, `docs/guides/new-app.md`.

The requirements document wins on behavior, copy, and state transitions. This
document wins on layout, spacing, and component structure.

---

## 1. Design intent

The page answers "what time is it there?" in one scan and "what time would a
meeting be?" in one more. It is a reference instrument, not a dashboard: no
cards for their own sake, no decorative chrome, no colour without a label.
Density is deliberate. Times use tabular monospace so columns line up and
digits do not jitter every second.

The page is one column. The city list, meeting controls, and timeline stack in
the order the user reads them.

---

## 2. Page anatomy

```
main.timezone                     max 1100px, centered, 16/32px padding
├── section.tz-summary            status band, not a card with actions
├── #tz-content
│   ├── #tz-loading               skeleton
│   ├── #tz-load-error            alert + Retry
│   └── .tz-ready
│       ├── section.tz-section    Cities
│       │   ├── .tz-section-head  h2 + add select + save chip
│       │   ├── #tz-warning
│       │   ├── #tz-empty
│       │   └── ul#tz-cities
│       ├── section.tz-section    Meeting time
│       │   ├── .tz-section-head  h2
│       │   ├── .tz-meeting-controls
│       │   ├── #tz-meeting-summary
│       │   ├── .tz-working-count
│       │   └── #tz-notice
│       ├── section.tz-section    Timeline
│       │   ├── .tz-section-head  h2
│       │   ├── #tz-timeline-scroll
│       │   └── .tz-dst-note
│       └── section.tz-section    Legend
│           └── ul.tz-legend
└── (global #status stays in the shell; this app does not write to it)
```

- Body/page: `app-page` from `app_base.html`; scope all rules under `.timezone`.
- Page padding: `var(--space-4)`; `calc(var(--space-4) * 2)` at ≥720px.
- Section gap: `calc(var(--space-4) * 2)`.
- Section heading: `h2`, 14px `--weight-medium`, sentence case, with a hairline
  rule that fills the remaining row width (reuse the Settings heading pattern).
- One `h1` (`Time Zones`) comes from `app_base.html`; section headings are `h2`;
  city names in the list are `h3`.

---

## 3. Summary strip

Markup:

```html
<section class="tz-summary" aria-label="Summary">
  <div class="tz-summary-main">
    <p class="tz-summary-reference" id="tz-reference">Reference: New York</p>
    <p class="tz-summary-clock">
      <span class="tz-clock" id="tz-clock">09:12:44</span>
      <span class="tz-summary-date" id="tz-today">Mon 9 Mar 2026</span>
      <span class="tz-summary-offset" id="tz-offset">UTC-04:00</span>
    </p>
  </div>
  <p class="tz-summary-count" id="tz-count">2 cities</p>
  <label class="tz-format">
    <input type="checkbox" id="tz-format"> 24-hour time
  </label>
</section>
```

- Surface: `--surface-2`, 1px `--border`, `--radius-md`, padding
  `var(--space-3) var(--space-4)`.
- Flex row, wrap, gap `var(--space-3)`; the format toggle sits at the end with
  `margin-left: auto`.
- Clock: `--font-mono`, `--text-base`, `--weight-medium`,
  `font-variant-numeric: tabular-nums`.
- Date and offset: `--text-sm`, `--text-muted`; offset is monospace.
- City count: `--text-sm`, `--text-muted`.
- Checkbox is 16px and its label is a 44px hit area.
- At 320px the strip wraps to three rows; nothing clips.

---

## 4. Cities

Section head:

```html
<div class="tz-section-head">
  <h2 class="tz-heading">Cities</h2>
  <span class="tz-rule" aria-hidden="true"></span>
  <div class="tz-add">
    <label class="tz-add-label" for="tz-add">Add a city</label>
    <select id="tz-add">…</select>
  </div>
  <span class="save-chip" id="tz-save-state" data-state="saved"
        role="status" aria-live="polite"></span>
</div>
```

- The heading rule is `flex: 1` with a 16px minimum, like Settings.
- Add control and chip wrap under the heading before 720px.
- Select: native, `min-height: 44px`, `max-width: 320px`, text 14px.
- Save chip reuses `.save-chip`; empty when idle.

City row:

```html
<li class="tz-city" tabindex="-1">
  <div class="tz-city-identity">
    <h3 class="tz-city-name">New York</h3>
    <code class="tz-city-zone">America/New_York</code>
  </div>
  <div class="tz-city-block tz-city-now">
    <p class="tz-block-label">Now</p>
    <p class="tz-city-time">09:12:44</p>
    <p class="tz-city-date">Mon 9 Mar 2026</p>
    <p class="tz-city-meta">UTC-04:00 · Reference</p>
  </div>
  <div class="tz-city-block tz-city-meeting">
    <p class="tz-block-label">At meeting</p>
    <p class="tz-city-time">09:12</p>
    <p class="tz-city-date">Mon 9 Mar 2026</p>
    <p class="tz-city-meta"><span class="tz-badge tz-badge--work">Working hours</span></p>
  </div>
  <div class="tz-city-actions">
    <button type="button" class="ghost">Set as reference</button>
    <button type="button" class="ghost tz-danger">Remove</button>
  </div>
</li>
```

- List reset: no bullets, no margin. The list is one surface card: `--surface`,
  1px border, `--radius-md`, overflow hidden; rows separated by 1px `--border`.
- Row grid: `minmax(150px, 1.1fr) minmax(170px, 1.2fr) minmax(190px, 1.3fr) auto`;
  gap `var(--space-3)`; padding `var(--space-3) var(--space-4)`.
- Identity: name 14px medium; zone ID `--font-mono`, 12.5px, `--text-muted`,
  `overflow-wrap: anywhere`.
- Block label: 12.5px uppercase, letter-spacing `.06em`, `--text-muted`.
- Time: `--font-mono`, 14px, `--weight-medium`, tabular numbers.
- Date/meta: 12.5px, `--text-muted`; meta wraps.
- Reference row: `background: var(--surface-2)` and a left 2px `--accent` bar
  (`box-shadow: inset 2px 0 0 var(--accent)`).
- Badges: inline-flex, 12.5px, padding 2px 8px, `--radius-sm`, border.
  - `tz-badge--work`: `--accent-soft` background, `--accent` text, transparent
    border.
  - `tz-badge--off`: `--surface-2` background, `--text-muted` text, `--border`.
  - `tz-badge--night`: `--surface-2` background, `--text-muted` text,
    `--border-strong`.
  - `tz-badge--unavailable`: same as off, text `Not available in this browser`.
- Actions: flex column, gap 4px, align stretch; buttons 36px visible height with
  a 4px hit ring (`.timezone button::after { inset: -4px }`), so the effective
  target is 44px. `Remove` uses `--text-muted` and turns `--danger` on hover.
- At ≤760px: two columns `minmax(0, 1fr) auto`; identity and actions on the
  first row, Now and At meeting stacked full width below. At ≤420px the actions
  wrap under the identity.
- Empty state replaces the list: `#tz-empty` with a 14px title
  **No cities yet**, the copy line, and **Use my time zone** as the only primary.
- One-city hint and 12-city limit note sit under the section head as
  `--text-sm --text-muted`.
- Warning region `#tz-warning`: 12.5px, `--text-muted`, left 2px `--danger` bar,
  4px padding; hidden when empty.

---

## 5. Meeting time

```html
<section class="tz-section tz-meeting" aria-labelledby="tz-meeting-heading">
  <div class="tz-section-head">
    <h2 class="tz-heading" id="tz-meeting-heading">Meeting time</h2>
    <span class="tz-rule" aria-hidden="true"></span>
  </div>
  <div class="tz-meeting-controls">
    <div class="tz-field">
      <label for="tz-date">Date in New York</label>
      <input type="date" id="tz-date">
    </div>
    <div class="tz-field">
      <label for="tz-time">Time in New York</label>
      <input type="time" id="tz-time" step="60">
    </div>
    <button type="button" class="ghost" id="tz-now">Now</button>
  </div>
  <p class="tz-meeting-summary" id="tz-meeting-summary" role="status"
     aria-live="polite">Meeting: Mon 9 Mar 2026, 09:12 in New York.</p>
  <p class="tz-working-count">Working hours in 2 of 2 cities.</p>
  <p class="tz-notice" id="tz-notice" role="status" hidden></p>
</section>
```

- Controls: flex, wrap, gap `var(--space-3)`, align end. Date field flexible
  (min 160px), time field 140px, Now button 44px.
- Inputs: 44px, `--surface`, `--border`, `--radius-sm`, 14px; labels 12.5px
  `--text-muted`, 4px gap.
- Summary: 14px, `--weight-medium`, `margin-top: var(--space-3)`.
- Working count: 12.5px, `--text-muted`.
- Notice: 12.5px, `--text-muted`, 1px `--border` top, padding-top 8px; hidden
  when there is no gap/fold notice.
- With zero cities all controls are disabled and the summary is hidden.

---

## 6. Timeline

```html
<div class="tz-timeline-scroll" id="tz-timeline-scroll" role="region"
     tabindex="0" aria-label="Timeline for Mon 9 Mar 2026">
  <table class="tz-table" id="tz-timeline">
    <caption class="sr-only">Local hours on Mon 9 Mar 2026, starting at 00:00 in New York.</caption>
    <thead>
      <tr>
        <th class="tz-corner" scope="col"><span class="sr-only">City</span></th>
        <th class="tz-hour" scope="col" aria-current="time">09</th>
        …
      </tr>
    </thead>
    <tbody>
      <tr>
        <th class="tz-row-head" scope="row">New York</th>
        <td class="tz-cell tz-cell--work tz-cell--selected">09<span class="tz-daymark">0</span></td>
        …
      </tr>
    </tbody>
  </table>
</div>
```

- Scroll region: `overflow-x: auto`, `border: 1px solid var(--border)`,
  `border-radius: var(--radius-md)`, `background: var(--surface)`.
  Focus ring on the region when focused.
- Table: `border-collapse: separate; border-spacing: 2px; min-width: 100%`.
- First column: `position: sticky; left: 0; z-index: 1; background: var(--surface);
  min-width: 132px; text-align: left; padding: 6px 12px 6px 8px;` with a right
  1px `--border` to separate it while scrolling.
- Header cells: 40px tall, min-width 40px, centered, monospace 12.5px,
  `--text-muted`; the selected header is `--text`, `--weight-medium`, with a
  2px `--accent` bottom border.
- Body cells: 40px tall, min-width 40px, centered, monospace 12.5px, radius 4px.
  - `.tz-cell--work`: `background: var(--accent-soft); color: var(--accent)`.
  - `.tz-cell--off`: `background: var(--surface); color: var(--text);
    box-shadow: inset 0 0 0 1px var(--border)`.
  - `.tz-cell--night`: `background: var(--surface-2); color: var(--text-muted)`.
  - `.tz-cell--weekend`: adds a dashed 1px `--border-strong` outline, not a fill.
  - `.tz-cell--selected`: `box-shadow: inset 0 0 0 2px var(--accent); font-weight:
    600` in addition to the classification; never replaces it.
- Day marker: a 9px superscript `+1`/`-1` in `--text-muted`.
- The scroll region has a subtle right-edge shadow only while scrollable; if
  implemented, use `--shadow` clipped by a pseudo-element. Optional; skip if it
  complicates the layout.
- DST note: 12.5px, `--text-muted`, margin-top 8px.
- At 320px only this region scrolls; the page itself must not.
- One-city helper: `--text-sm --text-muted` under the table.

---

## 7. Legend

```html
<ul class="tz-legend">
  <li><span class="tz-swatch tz-cell--work" aria-hidden="true"></span>Working hours — 09:00–17:59, Monday–Friday</li>
  <li><span class="tz-swatch tz-cell--off" aria-hidden="true"></span>Off hours</li>
  <li><span class="tz-swatch tz-cell--night" aria-hidden="true"></span>Night — 22:00–06:59</li>
  <li><span class="tz-swatch tz-swatch--weekend" aria-hidden="true"></span>Weekend</li>
  <li><span class="tz-swatch tz-swatch--selected" aria-hidden="true"></span>Selected meeting hour</li>
</ul>
```

- Flex wrap, gap `var(--space-3) var(--space-4)`; 12.5px.
- Swatch: 16×16, `--radius-sm`; the selected swatch uses the 2px accent ring;
  the weekend swatch uses the dashed outline.

---

## 8. States

| State | What renders |
| --- | --- |
| Loading | Summary placeholders; `#tz-loading` with 3 skeleton rows; `aria-busy="true"` on `#tz-content`; no sections |
| Load error | `#tz-load-error` alert, two lines and Retry; summary shows the stored count only |
| Ready | Summary + all four sections |
| Empty | Summary `0 cities`; Cities empty block with add select and Use my time zone; meeting controls and timeline disabled or hidden per spec |
| Saving | Chip `Saving…`; the changed control disabled |
| Save error | Chip in danger tone; previous list remains; failing control focused |
| 12 cities | Add select disabled; limit note visible |
| One city | Hint under the head; timeline renders with helper |
| DST notice | Notice line under the table |
| Gap/fold | `#tz-notice` under the meeting summary |
| Server no zones | Add select disabled; note `Time zones are not available on this server.` |
| Warning | `#tz-warning` under the section head |

Skeletons: 3 rows, height 64px, `--surface-2`, radius-sm.

---

## 9. Responsive rules

| Width | Behavior |
| --- | --- |
| ≥1100px | Content 1100px; city row 4 columns; summary one row |
| 760–1099px | Content fills; city row 4 columns compress; controls stay one row |
| 561–759px | City row 2 columns (identity/actions, then Now/At meeting full width); section head wraps |
| ≤560px | Add select full width; meeting fields full width; summary wraps; timeline keeps sticky first column |
| 320px | No page overflow; only the timeline scrolls; 200% zoom keeps the same structure |

---

## 10. Accessibility

- All controls are native. The add-city select is labelled, the date/time inputs
  have visible labels containing the reference city.
- Timeline region is focusable with an accessible name; arrow keys scroll it
  natively. The table has a caption and `scope` on header cells.
- No cell is focusable.
- Focus after add: the new row (`li`) receives focus with `tabindex="-1"` and
  its heading is announced. After remove: the next row, else the previous, else
  the add select. After set reference: the new reference row.
- Save chip is a polite status. Meeting summary is polite and debounced by the
  implementation. The per-second clock is not a live region.
- Classification is always text or a text badge in the row; colour alone is never
  the only signal in the legend or the table (visually hidden phrases per the
  spec).
- Effective targets are at least 44×44: 36px controls with a 4px hit ring, 44px
  inputs and selects.
- Focus visible: 2px `--focus-ring`, 2px offset.
- Dark mode uses the same classes and tokens.

---

## 11. CSS contract

| Class | Purpose | Key values |
| --- | --- | --- |
| `.timezone` | Page scope | max-width 1100, margin auto, 16/32 padding |
| `.tz-summary` | Status band | surface-2, border, radius-md, flex wrap |
| `.tz-clock` | Ticking clock | mono, 14px, medium, tabular-nums |
| `.tz-format` | 24-hour toggle | flex, 44px hit area |
| `.tz-section` | Section rhythm | margin-top 32 |
| `.tz-section-head` | h2 + rule + controls | flex wrap, 8/12 gap |
| `.tz-heading` | Section h2 | 14px, 550 |
| `.tz-rule` | Hairline | flex 1, 1px border |
| `.tz-add` | Add-city control | flex, 44px select |
| `.tz-city` | One city row | grid 4 columns, 12/16 padding |
| `.tz-city--reference` | Reference row | surface-2, 2px accent left |
| `.tz-city-identity` | Name + zone | min-width 0 |
| `.tz-city-zone` | IANA ID | mono, 12.5, muted, wrap |
| `.tz-city-block` | Now / meeting block | column, 4px gap |
| `.tz-block-label` | Block label | 12.5, uppercase, muted |
| `.tz-city-time` | Local time | mono, 14, tabular |
| `.tz-city-date` | Local date | 12.5, muted |
| `.tz-badge--work` | Working badge | accent-soft / accent |
| `.tz-badge--off` | Off-hours badge | surface-2 / muted |
| `.tz-badge--night` | Night badge | surface-2 / muted |
| `.tz-city-actions` | Row buttons | column gap 4 |
| `.tz-meeting-controls` | Date/time/Now | flex wrap, gap 12 |
| `.tz-field` | Labelled input | column, 4px gap |
| `.tz-meeting-summary` | Meeting line | 14, medium |
| `.tz-working-count` | Working count | 12.5, muted |
| `.tz-timeline-scroll` | Scroll region | overflow-x auto, border, radius |
| `.tz-table` | Timeline table | separate, 2px spacing |
| `.tz-row-head` | Sticky city cell | sticky left, surface, 132px min |
| `.tz-hour` | Header hour | 40px, mono, 12.5 |
| `.tz-cell` | Body hour | 40px, mono, 12.5, radius 4 |
| `.tz-cell--work/off/night` | Classification | see §6 |
| `.tz-cell--weekend` | Weekend modifier | dashed border |
| `.tz-cell--selected` | Selected hour | 2px accent ring |
| `.tz-daymark` | +1/-1 marker | 9px, muted |
| `.tz-legend` | Legend list | flex wrap |
| `.tz-swatch` | Legend marker | 16px square |
| `.tz-dst-note`, `.tz-notice` | Secondary notices | 12.5, muted |

Implementation notes:
- Reuse the global `.save-chip` and `.primary` / `.ghost` button classes.
- Delete nothing from `app.css`; append the app block at the end under a
  `/* Time Zones */` comment.
- Preserve every stable hook id in the requirements §9.6.
- No inline style or script; no new dependency.
