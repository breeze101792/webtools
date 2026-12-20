# Calculator — interface design

Status: ready for implementation.
Behaviour and copy: `docs/requirements/calculator-app.md`.
Modules: `docs/architecture/calculator-frontend.md`.
Tokens: `docs/ui/tokens.md`. This design adds no colour, type, radius, or shadow
token.
Components: `docs/ui/components.md`, section **Calculator**.
Mockup: `docs/design/calculator.html`.
Related: `docs/ui/pages.md`, `docs/guides/new-app.md`.

The requirements document wins on behaviour, numeric rules, and copy. This
document wins on layout, spacing, and component structure.

---

## 1. Design intent

A calculator is a keypad with a readout. The readout is the product, so it gets
the largest type on the page and never moves between modes. The keypad below it
keeps the same footprint and the same physical positions for digits and `=`
across Standard and Scientific; only the surrounding function keys change.

Programmer mode adds information density above the keypad: four base rows, the
width and signed controls, and the bit ladder. These are read as a block, top to
bottom, from most abstract (HEX) to most concrete (bits).

There is no card for the calculator itself. The display is a surface; the keys
are the page. History is a quiet aside, visible at desktop width and stacked
below at narrow width.

The page fills the viewport instead of trailing off under it. The keypad is the
only elastic surface: it takes whatever height the display and the strips leave,
so nothing scrolls to reach a key. See §2.1.

---

## 2. Page anatomy

```
main.calculator                     full width, 16/32px padding,
                                    full height below the bar, flex column
├── .calc-tabs                      tablist: Standard | Scientific | Programmer
└── .calc-layout                    grid: minmax(0,1fr) clamp(280px,22vw,480px)
                                    at >=1000px, one stretched row
                                    at >=1000px
    ├── section.calc-main           aria-label="{Mode} calculator"
    │   ├── #calc-panel             tabpanel
    │   │   ├── .calc-display       surface-2, border, radius-md
    │   │   │   ├── .calc-display-head
    │   │   │   │   └── .calc-tag           angle / width / M marker
    │   │   │   ├── .calc-base-rows         Programmer only
    │   │   │   ├── #calc-expression
    │   │   │   ├── #calc-result
    │   │   │   └── #calc-notice
    │   │   ├── .calc-controls     display: contents unless §6.6 splits
    │   │   │   ├── .calc-strip     memory strip
    │   │   │   ├── .calc-width-row Programmer only
    │   │   │   └── .calc-wordops   Programmer only: NOT Lsh Rsh
    │   │   ├── .calc-fnpad         Scientific only: 4 × 4 function grid
    │   │   ├── #calc-keypad        grid of keys
    │   │   └── .calc-bits          Programmer only: bit ladder,
    │   │                           beside the pad at >=1280px (§6.6)
    │   └── #calc-announcer         visually hidden polite region
    └── aside.calc-history          History + Clear history + list
```

- Body/page: `app-page` from `app_base.html`. Every rule is scoped under
  `.calculator`.
- Page padding: `var(--space-4)`; `calc(var(--space-4) * 2)` at ≥720px.
- Gap between the tabs, the display, the strips, the keypad, and the bit
  ladder: `var(--space-3)`.
- Type sizes quoted in this document are the narrow-window values. §11.1 scales
  the readout and the key labels with the window width; the numbers here are the
  `clamp()` minima.
- One `h1` (`Calculator`) comes from `app_base.html`. The page adds no other
  heading above the keypad. The history aside has an `h2` reading **History**.
- The page is one column below 1000px.

### 2.1 Height contract

Requirement: the calculator is usable without scrolling the page; the history
may scroll, the keypad may not.

`main.calculator` is the flex child of `body.app-page`, so it owns the height
below the bar (`--bar-h`, 52px). The chain from that box down to the keypad
carries the spare height, and only the keypad spends it.

| Element | Rule | Why |
| --- | --- | --- |
| `main.calculator` | `display: flex; flex-direction: column`; keep `flex: 1 1 auto; min-height: 0` and `overflow-y: auto` | Owns the height below the bar; the scroll region is the fallback for §2.1.1 |
| `.calc-tabs` | `flex: 0 0 auto` | Fixed chrome, never compresses |
| `.calc-layout` | `flex: 1 1 auto`, and **no** `min-height` | The default `auto` floor is what makes a too-short window scroll instead of compressing keys |
| `.calc-layout` at ≥1000px | `align-items: stretch; grid-template-rows: minmax(min-content, 1fr)` | One row: the full height when the content fits, the content height when it does not, so the aside always matches the calculator column |
| `section.calc-main` | keeps its column layout; no flex properties | It is a stretched grid item, not a flex item |
| `#calc-panel` | `flex: 1 1 auto` | Takes the row height |
| `.calc-display`, `.calc-strip`, `.calc-fnpad`, `.calc-width-row`, `.calc-wordops`, `.calc-bits` | `flex: 0 0 auto` | Fixed chrome keeps its intrinsic height and never clips |
| `#calc-keypad` | `flex: 1 1 auto`; `grid-auto-rows: minmax(48px, 1fr)` (44px at ≤560px) | The elastic surface. Six rows in Standard and Scientific, five in Programmer; the rows share the height equally |
| `aside.calc-history` | `display: flex; flex-direction: column` | Its list, not the page, owns the scroll (§7) |
| `.calc-history-list` at ≥1000px | `flex: 1 1 auto; height: 0; max-height: none` | `height: 0` is load-bearing (see below); `flex-grow` then gives the list the aside's remaining height and the list scrolls |

- `height: 0` on the history list is the rule that makes the contract work, and it
  is not obvious. A scroll container's intrinsic height is its content height, and
  `minmax(min-content, 1fr)` takes its floor from the grid item's content — so
  without `height: 0` the aside's fifty rows set the row floor: past about ten
  rows `main.calculator` scrolls *and* the keys grow past the viewport, while the
  list never scrolls. Measured with 50 rows and no `height: 0`: row 2674px, key
  407px, list not scrollable. With it: row 640px, key 68px, list scrolls.
- `min-height: 0` on `main.calculator` is inherited from today's rule and is
  inert: a scroll container's automatic minimum is already zero. It is kept to
  avoid churn, not because the height chain depends on it. Nothing else in the
  chain sets `min-height`.
- The display does not stretch. The readout is a fixed read and the keys are the
  page (§1); a display that grew with the window would push the keys down for no
  benefit.
- No maximum key height is set. On a 1600px-tall viewport the rows are large; that
  is the intent of this contract, not an accident.
- `=` keeps `grid-row: span 2` and spans two stretched rows (at 1440 × 813 a key is
  66px, so `=` is 144px). The pads differ in row count (six, six, five) and in
  column count (four, four, six); `grid-auto-rows` covers all three without a
  rule per mode.
- The 1100px content cap is removed: `main.calculator` is `width: 100%` with no
  `max-width` and no auto margin. Width and type scaling are §11.1; this section
  is about height only.

### 2.1.1 When it does not fit

- "Scroll" here means `main.calculator`'s own scroll region, not the document.
  `body` is `height: 100%` with a fixed bar, so the document never overflows;
  content taller than the window scrolls inside `main`, exactly as it does today.
  Every check below is made against the scrollbar on `main`, or by comparing its
  `scrollHeight` with its `clientHeight`.
- Programmer mode is the tall one: stacked, the base rows, the width row, the
  word-ops strip, six key rows, and an eight-row bit ladder exceed any laptop
  window. §6.6 splits the panel from 1280px and that is what makes the mode fit;
  below 1280px, or in a window shorter than the minimum, `.calc-layout` settles at
  its `min-content` height, the aside matches it, `main.calculator` scrolls, and
  the keypad sits at its 48px floor. The stretch is a by-product of `1fr` against a
  larger box, so it disappears on its own — no mode branch, no JavaScript.
- Minimum viewport heights, measured in Chromium at the 48px key floor (the
  values are viewport heights, not window heights; window chrome costs a further
  60–90px): Standard 638px, Scientific 851px (the 4 × 4 function pad), Programmer
  675px with the ≥1280px split of §6.6 and about 1334px below that width.
- What that means for real screens: every current laptop viewport (≈640–700px)
  fits Standard; Scientific fits from about 850px of viewport, so it needs a
  window of about 930px and does *not* fit a 768px-tall laptop; Programmer fits
  from about 675px of viewport once the page is 1280px wide, so a 768px-tall
  laptop fits Standard and Programmer. On a 1080p screen, maximized (≈990px of
  viewport), all three modes fit; on a 1440 × 900 window all three fit.
- Below 1000px the layout has two grid rows (calculator, then history), so the
  calculator column is content-height and the keypad gets no spare height: keys
  stay at their minimum and `main` scrolls to the history as it does now.
  Stretching is a two-column behaviour; keeping the history off-screen on a narrow
  window is not worth a second scroll container.
- Mobile keeps today's behaviour: `main` is sized by the layout viewport, so
  browser UI can cover the last keys and there is no document scroll to reveal
  them. The ≥1000px contract does not apply there; fixing it would mean dynamic
  viewport units on `body`, which is a shell change, out of scope here.
- Text zoom: at 200% the fixed chrome grows, the keypad gives up its spare height
  first, then `main` scrolls. Not measured; the floor arithmetic above is the
  reason to expect it.

---

## 3. Mode tabs

```html
<div class="calc-tabs" id="calc-tabs" role="tablist" aria-label="Calculator mode">
  <button class="calc-tab" id="calc-tab-standard" role="tab"
          aria-selected="true" aria-controls="calc-panel" data-mode="standard">Standard</button>
  <button class="calc-tab" id="calc-tab-scientific" role="tab"
          aria-selected="false" aria-controls="calc-panel" data-mode="scientific">Scientific</button>
  <button class="calc-tab" id="calc-tab-programmer" role="tab"
          aria-selected="false" aria-controls="calc-panel" data-mode="programmer">Programmer</button>
</div>
```

- Tab bar follows the Settings subnav pattern: one bottom hairline; each tab is
  36px tall with a 44px hit area, 12.5px/550, transparent background.
- Selected: `--text` with a 2px `--accent` underline; unselected:
  `--text-muted` with no underline.
- Selected state is also carried by `aria-selected`, never colour alone.
- At 320px the three tabs share the width equally and the labels stay on one
  line; no ellipsis.

---

## 4. Display

```html
<div class="calc-display">
  <div class="calc-display-head">
    <button class="calc-tag" id="calc-angle" hidden>DEG</button>
    <span class="calc-tag" id="calc-width" hidden>QWORD · signed</span>
    <span class="calc-tag" id="calc-memory-marker" hidden>M</span>
  </div>
  <div class="calc-base-rows" id="calc-base-rows" hidden>…</div>
  <p class="calc-expression" id="calc-expression" aria-label="Expression"></p>
  <output class="calc-result" id="calc-result" aria-label="Result"
          aria-live="off">0</output>
  <p class="calc-notice" id="calc-notice" role="status" hidden></p>
</div>
```

- Surface: `--surface-2`, 1px `--border`, `--radius-md`, padding
  `var(--space-3) var(--space-4)`.
- `.calc-display-head` is a flex row, wrap, gap `var(--space-2)`, min-height
  20px. Tags are 12.5px `--text-muted`; the memory marker is mono, medium, and
  carries the text `M`.
- `#calc-angle` is visible in Scientific only; `#calc-width` in Programmer only.
  A hidden tag does not reserve space.
- The width tag is the third place the width and signed state appear, after the
  width segments and the signed checkbox; it is the only one visible while the
  keypad has focus, so it stays.
- `.calc-expression` is right-aligned, mono, 12.5px `--text-muted`, one line,
  `overflow-x: auto`, `white-space: nowrap`. On update, scroll it to the end so
  the caret end stays visible.
- `.calc-result` is right-aligned, mono, `font-variant-numeric: tabular-nums`,
  `font-size` from §11.1 (24px at the narrow end, 72px on a wide window), weight
  550, `overflow-x: auto`, `white-space: nowrap`, min-height 1.2em. Sixteen
  significant digits must fit at 320px without wrapping; the result scrolls
  inside the display if a pathological string is longer.
- `.calc-notice` sits under the result, 12.5px, `--text-muted`, with a top
  hairline and `padding-top: var(--space-2)`. It is hidden when there is no
  notice. It uses `role="status"`.
- Error state: `#calc-result` gets `data-tone="error"`, which sets
  `color: var(--danger)`. The expression line stays visible.
- Result `0` on load. The display never shows an empty result line.

### 4.1 Base rows (Programmer)

```html
<div class="calc-base-rows" role="radiogroup" aria-label="Input base">
  <button class="calc-base-row" id="calc-base-row-hex" role="radio"
          aria-checked="false" data-base="hex">
    <span class="calc-base-label">HEX</span>
    <span class="calc-base-value" id="calc-base-hex">FF</span>
  </button>
  … DEC, OCT, BIN …
</div>
```

- One bordered surface inside the display, separated from the result by a
  hairline.
- Each row is a full-width button: base label 12.5px/550 `--text-muted` on the
  left, value mono 14px right-aligned.
- Selected input base: `--row-selected` fill, `--text` value, and a 3px accent
  bar on the left. `aria-checked="true"` carries the state for assistive tech.
  Selection is never colour alone.
- The value cell scrolls horizontally inside its row when a 64-bit BIN string
  is wider than the page; the row itself never pushes the page wider.
- Row height 36px, hit area 44px.
- At ≥1280px in Programmer the four readouts share one line instead of stacking
  (§6.6): each is a `flex: 1 1 0` pill keeping its label and value side by side,
  and a value wider than its pill still scrolls inside it. The group keeps
  `role="radiogroup"`; arrow keys move across instead of up and down.

### 4.2 Width and signed (Programmer)

```html
<div class="calc-width-row">
  <div class="calc-segmented" role="radiogroup" aria-label="Word size">
    <button role="radio" aria-checked="false" data-width="8" id="calc-width-byte">BYTE</button>
    … WORD, DWORD, QWORD …
  </div>
  <label class="calc-signed"><input type="checkbox" id="calc-signed"> Signed values</label>
</div>
```

- Segmented control follows the mode-tab styling at 32px height, 44px hit area.
  Each segment's accessible name is `8-bit width (BYTE)`, and so on.
- The signed checkbox is 16px inside a 44px label.
- The current width and signed state are also written as text in the display
  head (`QWORD · signed`), so the state is readable without focusing the
  controls.

### 4.3 Bit ladder (Programmer)

```html
<div class="calc-bits" id="calc-bits" role="group" aria-label="Bits">
  <button class="calc-bit" data-bit="63" aria-pressed="false" aria-label="Bit 63">63</button>
  … 0 …
</div>
```

- 8 columns × 8 rows, highest bit first, read left to right then top to bottom.
  16 columns × 4 rows in the ≥1280px split (§6.6); arrow keys follow whichever
  grid is on screen.
  There is no row-label column; each cell's accessible name carries its bit
  index, which keeps the cells wide enough at 320px.
- A cell is at least 32px wide and 44px tall at desktop, 32 × 36px at 320px. In
  the ≥1280px split (§6.6) the height stays 44px, the ladder is top-aligned, and the
  column count is 8 or 16 by available width; it never stretches to the pad's height.
  The value `1`/`0` is mono 12.5px, medium; a set cell shows `1`, a clear cell
  shows `0`. This is the documented 44px exception from §10.4: eight columns
  plus labels cannot reach 44px each at 320px, and every bit is keyboard
  reachable.
- A set bit uses `--accent-soft` with `--text`; a clear bit uses `--surface`.
  Set state is also carried by `aria-pressed` and the visible `1`/`0`.
- Cells at or above the current width: muted text, `--surface-2` fill, native
  `disabled`, `aria-disabled="true"`, and not focusable.
- The ladder sits below the keypad with a hairline above it, and beside the pad
  from 1280px (§6.6).

---

## 5. Strips and function pad

### 5.1 Memory strip

```html
<div class="calc-strip" role="group" aria-label="Memory">
  <button data-key="mc">MC</button>
  <button data-key="mr">MR</button>
  <button data-key="m+">M+</button>
  <button data-key="m-">M−</button>
  <button data-key="ms">MS</button>
</div>
```

- One row above the keypad, 5 equal columns, 40px tall, 44px hit area,
  `--surface-2` fill, 12.5px/550.
- Present in all three modes.
- `MS`, `M+`, and `M−` are inactive while the display is in error; `MR` and
  `MC` stay enabled.

### 5.2 Scientific function pad

```html
<div class="calc-fnpad" role="group" aria-label="Scientific functions" data-cols="4">
  <button data-key="inv" aria-pressed="false">2nd</button>
  <button data-key="sin">sin</button>
  …
</div>
```

- A 4 × 4 grid above the numeric pad, Scientific mode only: 16 keys, 44px tall,
  44px hit area, `--surface-2` fill, 13px/550. It matches the numeric pad's
  width, so the two grids align on both edges.
- Rows:

```
2nd   sin    cos   tan
ln    log₁₀  x²    x^y
√     1/x    n!    π
e     EXP    (     )
```

- `2nd` is a toggle with `aria-pressed`; when active the three trig keys read
  `sin⁻¹`, `cos⁻¹`, `tan⁻¹` and `2nd` takes an accent-soft fill.
- The angle unit is a text button in the display head (`#calc-angle`), not a
  key: it cycles `DEG` → `RAD` → `GRAD`, shows the current unit, and takes a
  44px hit area. Hidden outside Scientific.
- Disabled in error state: `sin`, `cos`, `tan`, `ln`, `log₁₀`, `x²`, `x^y`,
  `√`, `1/x`, `n!`, `EXP`, `(`, `)`. `2nd`, `π`, and `e` stay enabled.

---

## 6. Keypad

```html
<div class="calc-keypad" id="calc-keypad" role="group"
     aria-label="Keys" data-cols="4">…</div>
```

- CSS grid, gap `var(--space-2)`. `.calc-keypad[data-cols="4"]` sets four equal
  columns, `[data-cols="6"]` sets six. No inline style is used.
- A spanning key carries `data-span="2"`, matching the `rowSpan`/`width` in its
  key record; the span is visual and has no ARIA meaning inside a group.
- Standard and Scientific share the same 4-column numeric pad, so digit
  positions and the `=` corner do not move between them.
- Key size: min-height 48px desktop, 44px at ≤560px; `--radius-sm`; 1px
  `--border`; `--surface` fill; UI font, weight 550, size from §11.1; tabular
  numerals on digits. The minimum is a floor, not the size: the rows stretch to
  fill the height left over by the display and the strips (§2.1), so a tall
  window gives tall keys instead of empty space under the pad. Columns are
  `1fr` each, so the keys also widen with the window (§11.1).
- Key tones:
  - digits: `--surface`, `--text`;
  - operators and functions: `--surface-2`, `--text`;
  - `=`: `--accent` fill, `--accent-fg` text;
  - `C`, `CE`, `⌫`: `--surface-2`, `--text-muted`;
  - disabled (base-gated digits): `--surface-2` fill, `--text-muted`,
    `cursor: not-allowed`, native `disabled`. No opacity is applied; the muted
    token alone carries the state and keeps 4.5:1 contrast.
- Focus: `outline: 2px solid var(--focus-ring); outline-offset: 2px` on the
  roving key.
- Hover uses `--row-hover`; active uses `--row-selected`.

### 6.1 Numeric pad (Standard and Scientific)

```
C    CE   ⌫   ÷
%    ±    Ans  ×
7    8    9   −
4    5    6   +
1    2    3   =
0    …    .   
```

- Four columns × six rows. `=` is a single key spanning rows 5 and 6 of the
  last column. In the bottom row, `0` spans columns 1–2 and `.` sits in column
  3; column 4 is covered by the spanning `=`.
- The visible result is the same in both modes; Scientific simply adds the
  function pad above this pad.
- `%`, `±`, and `Ans` are ordinary keys in this pad, so no utility strip is
  needed.

### 6.2 Scientific function keys

The 16 function keys are the grid in §5.2. Their behavior is in requirements
§4.3; their layout matches the numeric pad's width, so the two grids align on
the left and right edges.

`sin`/`cos`/`tan` labels change to `sin⁻¹`/`cos⁻¹`/`tan⁻¹` under `2nd`.
Labels use Unicode superscripts so the key width does not change; the accessible
name is **Inverse sine**, and so on.

### 6.3 Programmer pad

```
A    B    C    D    E    F
7    8    9    CE   C    ⌫
4    5    6    ÷    ×    Mod
1    2    3    −    +    =    (spans rows 4–5)
0    ±    AND  OR   XOR
```

- Six columns × five rows. The pad was five × six until the mode was made to fit
  a window (§6.6): one row fewer is 56px, and the extra column is free on the
  widths where the panel splits. `=` is the only spanning key: `rowSpan: 2` in
  `keys.js`, rendered as `data-span="2"` and `grid-row: span 2`. No ARIA span
  attribute is used; `aria-rowspan` is not valid on a button outside a grid.
- Arrow navigation treats `=` as one key covering rows 4 and 5. Movement is by
  column: `ArrowDown` from `+` lands on `XOR`; `ArrowDown` from `−` lands on `OR`;
  `=` has no cell below it, so `ArrowDown` there does nothing.
- Digits keep their calculator order — `7 8 9` above `4 5 6` above `1 2 3` above
  `0` — and the hex letters sit on one row above them.
- `NOT`, `Lsh`, and `Rsh` are the `.calc-wordops` strip above the pad:

```html
<div class="calc-wordops" role="group" aria-label="Bit operations">
  <button data-key="not">NOT</button>
  <button data-key="lsh">Lsh</button>
  <button data-key="rsh">Rsh</button>
</div>
```

- Three equal columns, 40px tall, 44px hit area, `--surface-2`, 12.5px/550.
- Accessible names: **NOT**, **Left shift**, **Right shift**.
- The strip is Programmer only.
- At ≥1280px it moves into the controls row beside the width control and the
  ladder takes the right-hand column (§6.6).

### 6.6 Programmer at ≥1280px

Programmer carries two blocks the other modes do not: the base readouts and the
64-cell ladder. Stacked, they do not fit any laptop viewport. So from 1280px the
panel itself changes shape, and the ladder moves beside the pad.

`#calc-panel[data-mode="programmer"]` becomes a two-column grid:

```css
grid-template-columns: minmax(0, 1fr) minmax(512px, 560px);
grid-template-rows: auto auto minmax(min-content, 1fr);
gap: var(--space-2) var(--space-4);
```

| Area | Placement |
| --- | --- |
| `.calc-display` | row 1, spans both columns; padding trimmed to 8/12 (§6.6 cost) |
| `.calc-controls` | row 2, spans both columns, a flex row: memory strip, width control, NOT/Lsh/Rsh |
| `#calc-keypad` | row 3, column 1 |
| `.calc-bits` | row 3, column 2, `align-self: start`, `align-content: start`, `grid-auto-rows: 44px`, 8 columns (16 on a wide or short window) |

- The three strips are grouped in one `.calc-controls` wrapper in the template.
  Outside this media query the wrapper is `display: contents`, so every other
  mode and every narrower Programmer keeps the stacked order exactly as before.
- **Bits per row follow the room available.** The split default is 8 bits a row
  (8 rows, cells about 69px wide at 1440). It becomes 16 a row in two cases:
  - the panel reaches 1422px wide, where the 512px ladder column still gives a
    34px cell — a 1440p screen;
  - the viewport is 800px tall or shorter, where 16 a row keeps the ladder at four
    rows (188px) and the whole mode inside the window.

  Below those the wider cell wins and the ladder is 368px tall. Both counts are
  plain CSS: a `@container panel (min-width: 1422px)` query on the panel and a
  `@media (max-height: 800px)` fallback.
- Rows are `grid-auto-rows: 44px` and the grid is `align-self: start;
  align-content: start`: cells keep 44px and the ladder ends where it ends,
  top-aligned with the pad. They must not stretch — a fourth of a 1080p column is
  136px, which reads as four long bars rather than a bit ladder. The top hairline
  stays.
- The ladder's column count is what `index.js` reads on a keypress, so arrow keys
  follow whichever grid is on screen (§6.5).
- The pad is six columns × five rows (§6.3), so the row of digits is 56px shorter
  than it was.
- The four base readouts share one line (§4.1). That is what pays for the ladder
  column: 176px of stacked rows become 44px.
- The keypad keeps its six columns and five rows. Its rows still stretch
  (`grid-auto-rows: minmax(48px, 1fr)`, §2.1), so the keys fill whatever the ladder
  does not.
- The split is set on the panel, not the page: `data-mode` on `#calc-panel` is
  written by `renderShell` and starts as `standard` in the template. It is a
  layout hook only; no behaviour branches on it.
- Below 1280px Programmer keeps the stacked layout of §6.3 and scrolls as before.
  The split needs a 512px ladder column, and a narrower page would squeeze the ladder
  cells below 32px or the key columns below the 44px target.
- Minimum viewport height with the split: **675px**, measured. A 768px-tall laptop
  (about 681px of viewport) fits; a 720px-tall one does not. Stacked, the mode
  needs about 1334px.

### 6.4 Base gating

- Digit buttons for `8` and `9` are disabled at OCT; `2`–`9` and `A`–`F` are
  disabled at BIN.
- In HEX, `A`–`F` are digits. In DEC, OCT, and BIN they are disabled.
- The disabled set is derived from `keys.js` `baseGate`, both for rendering and
  for the keyboard path. Disabled keys are not focusable and do not enter the
  roving order.
- Digits remain in their positions; nothing reflows when the base changes.

### 6.5 Roving focus

- Each keypad group (the scientific function pad, the numeric pad, the
  programmer pad) has one tab stop; the bit ladder has its own. There are at
  most four tab stops in the calculator, not one per key.
- Within a group, `ArrowLeft`/`ArrowRight` move within the row,
  `ArrowUp`/`ArrowDown` within the column, `Home`/`End` to the row ends.
- Movement skips disabled keys. The spanning `=` and `0` are members of their
  columns and rows as described in §6.1 and §6.3.
- `Enter` and `Space` activate the focused key.
- `Tab` leaves the group and lands on the next control after it.

---

## 7. History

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

- Bordered surface, `--surface`, 1px `--border`, `--radius-md`. The aside is a
  column (§2.1): its list owns the vertical scroll, the page never does.
- The list fills the aside and scrolls inside it: `flex: 1 1 auto; height: 0;
  max-height: none` at ≥1000px. `height: 0` is required — without it the list's
  content sets the grid row's floor and the list never scrolls (§2.1). The old
  fixed `max-height: 420px` goes away; 420px has no remaining job at any width.
- Each row is a `<button>`: expression in 12.5px `--text-muted`, result in mono
  14px `--text`, right-aligned beneath it. Accessible name:
  `Use the result {result} from {expression}`.
- The selected/hovered row uses `--row-hover`. Clicking copies the value into
  the current entry and moves focus to the keypad's roving key.
- Newest first. `Clear history` is disabled when the list is empty.
- Empty state is one muted sentence; the list is hidden while it shows.
- At <1000px the aside moves below the keypad and the list max-height drops to
  240px. At 320px the rows wrap; the result never clips.
- History is per mode. Switching modes re-renders the list for that mode.

---

## 8. States

| State | Display | Other surfaces |
| --- | --- | --- |
| Empty / after `C` | `0`, empty expression | history unchanged |
| Entering | expression line grows; result shows the literal being typed, or the last operand after an operator | `=` enabled |
| Result | expression line shows `{expression} =`; result shows the value | history gains one row |
| Error | result shows the §7.1 copy in `--danger`; expression kept | `MS`, `M+`, `M−`, operators ignored; `C`, `⌫`, digits active |
| Notice | notice line visible; value unchanged | clears on the next key |
| Memory set | `M` marker visible | `MC`/`MR` enabled |
| History empty | — | `No calculations yet.`; Clear history disabled |
| Storage blocked | no visible change | persistence silently unavailable |

- No loading state exists: the page renders from synchronous state.
- No modal, no toast, no confirmation. `Clear history` acts immediately.

---

## 9. Keyboard and focus map

- The document-level map is defined in requirements §3.8 and implemented from
  `keys.js`; this design adds no shortcuts.
- `Alt+1..3` moves between tabs. The newly selected tab receives focus only when
  the switch came from the keyboard.
- The mode tabs are in the tab order before the keypad. The memory strip and
  word-ops strip are ordinary buttons in the tab order.
- The bit ladder is one tab stop with its own roving index; arrows move between
  enabled cells.
- History rows are in the tab order after the keypad and ladder.
- After `=` the focus does not move. The result is announced on the polite
  region; focus stays on the key that was activated.

---

## 10. Accessibility

### 10.1 Structure

- One `main` labelled **Calculator**.
- Tabs are `role="tab"` inside `role="tablist"`; the display, strips, keypad,
  and bit ladder live in one `role="tabpanel"` with `aria-labelledby` pointing
  at the active tab.
- `h1` from the shell; `h2` **History** in the aside. No level is skipped.
- Base rows are `role="radiogroup"` with `role="radio"` children and
  `aria-checked`. Width segments use the same pattern. Signed is a native
  checkbox.
- Every keypad and the memory/word-ops strips are `role="group"` with a label.
  No `role="grid"` is used, because a key that spans two rows cannot cross
  `role="row"` containers. Roving tabindex and arrow movement provide the
  keyboard behaviour without grid semantics.

### 10.2 Names and states

- Glyph keys carry explicit names: `⌫` → **Backspace**, `CE` → **Clear entry**,
  `C` → **Clear**, `±` → **Change sign**, `√` → **Square root**,
  `x²` → **Square**, `x^y` → **Power**, `1/x` → **Reciprocal**,
  `n!` → **Factorial**, `EXP` → **Exponent**, `sin⁻¹` → **Inverse sine**,
  `log₁₀` → **Common logarithm**, `ln` → **Natural logarithm**.
- `2nd` uses `aria-pressed`. The angle button states the unit in its name.
- Base rows and width segments use `aria-checked`; the input base also has a
  visible accent bar and label weight.
- Disabled digits use the native `disabled` attribute.
- The memory marker is text `M`, not a colour.

### 10.3 Announcements

- `#calc-announcer` is visually hidden, `role="status" aria-live="polite"
  aria-atomic="true"`. It receives `{expression} = {result}` after `=` and the
  error copy after an error. It is cleared 1 second later.
- The notice line has its own `role="status"`; the two never receive the same
  text.
- Digit presses are not announced. The visible result is readable on demand
  through the shell's normal reading order.
- The announcer is updated after the DOM result has been written, so a screen
  reader hears the final text.

### 10.4 Targets, contrast, motion

- Every interactive target is at least 44 × 44 CSS px: tabs, keys, memory and
  word-ops buttons, base rows, width segments, signed label, history rows,
  Clear history.
- Bit-ladder cells are the one documented size exception: at least 32 × 36 px,
  keyboard-reachable, each named `Bit {n}`. Requirements §9 records the
  exemption and its reason.
- Programmer keys are about 43 × 48 px at 320px wide, a second recorded exception:
  six columns do not reach 44px inside 288px of content width, and the alternative
  — a different pad for phones — would move every digit.
- Disabled contrast: the disabled key text is `--text-muted` on `--surface-2`,
  which meets 4.5:1 in both themes. No opacity is applied at any width.
- Focus ring on every focusable surface, including bit cells and history rows.
- No animation beyond the token-free hover/active background change; no
  transitions are added, so reduced motion needs no branch.
- Disabled keys use the muted token alone, at every width.
- No inline script, no `<style>`, no `style=` attribute; the grid column count
  is a `data-cols` attribute, and the spanning `=` and `0` are
  `data-span` attributes styled from CSS.

---

## 11. Responsive rules

| Width | Layout |
| --- | --- |
| ≥1000px | Full-width two columns: calculator column `minmax(0,1fr)` + history aside `clamp(280px, 22vw, 480px)`. Result 36–72px. Page is exactly one viewport tall while the content fits; the keypad absorbs the spare height and the history list scrolls. |
| 760–999px | One column, full width; history below the bit ladder/keypad. Result up to 36px. Keys at their minimum height; the calculator pane scrolls. |
| 560–759px | One column; the strips stay on one row; keys at the 48px floor; result at the 24px clamp minimum. |
| 320–559px | Page padding 16px; tabs equal width; base-row values scroll inside their row; bit cells 32 × 36px; result 28px. No page-level horizontal scroll. Programmer's six columns give keys about 43px wide at 320px — the one recorded key-width exception (§10.4). |
| ≥1280px, Programmer | Panel splits: six-column pad left, 16 × 4 bit ladder right, base readouts on one line, memory strip and width control and NOT/Lsh/Rsh on one row (§6.6). |

- The keypad never scrolls horizontally; its columns shrink to the available
  width down to the 44px target, then the page is at its minimum supported
  width.
- No upper width bound exists at any breakpoint. On a 2560px window the four
  keypad columns are about 490px wide each; §11.1 keeps the labels and the
  readout in proportion so the keys do not read as empty.
- Height rules are in §2.1: no scroll at ≥1000px while the content fits, keys grow
  with the viewport, the history list scrolls in place. Minimum viewport heights
  at the 48px key floor: Standard 638px, Scientific 851px, Programmer 675px from
  1280px wide (about 1334px below that, §6.6). Below those the calculator pane scrolls
  as it does today.
- At 200% text zoom the display, strips, and history stack without clipping;
  the keypad grid grows vertically.

### 11.1 Fluid width and type

The page uses the window width; the content does not scale by a fixed factor
either. Rules:

- `main.calculator`: `width: 100%`, no `max-width`, no auto margin. Page padding
  stays `var(--space-4)`, `calc(var(--space-4) * 2)` at ≥720px — the only inset.
- `.calc-layout` at ≥1000px: `grid-template-columns: minmax(0, 1fr) clamp(280px, 22vw, 480px)`.
  The aside keeps its 280px floor and stops at 480px so history rows do not
  become one long line; the calculator column takes everything else.
- Keypad columns stay `repeat(4, minmax(0,1fr))` and `repeat(5, minmax(0,1fr))`
  (§6). No width media query touches them: a wider window gives wider keys.
- Type that belongs to the readout or the keys scales with the window. Every size
  is `clamp(min, k·vw, max)`, where the minimum is today's token value, so a
  narrow window renders exactly as it does now and only wider windows grow.

| Element | `font-size` |
| --- | --- |
| `.calc-result` | `clamp(24px, 3.6vw, 72px)` |
| `.calc-result--long` | `clamp(18px, 2.2vw, 40px)` |
| `.calc-result[data-tone="error"]` | `clamp(18px, 2.4vw, 44px)` |
| `.calc-expression`, `.calc-tag` | `clamp(12.5px, 0.9vw, 20px)` |
| `.calc-base-label` | `clamp(12.5px, 0.8vw, 16px)` |
| `.calc-base-value` | `clamp(14px, 0.95vw, 20px)` |
| `.calc-strip button` | `clamp(12.5px, 0.9vw, 18px)` |
| `.calc-wordops button`, `.calc-segmented button`, `.calc-signed` | `clamp(12.5px, 0.9vw, 18px)` |
| `.calc-fnpad .calc-key` | `clamp(13px, 0.9vw, 18px)` |
| `.calc-key` (keypad) | `clamp(15px, 1.05vw, 24px)` |
| `.calc-bit-index` | `clamp(11px, 0.7vw, 14px)` |
| `.calc-bit-value` | `clamp(12.5px, 0.85vw, 18px)` |
| `.calc-history-expr` | `clamp(12.5px, 0.85vw, 18px)` |
| `.calc-history-value` | `clamp(14px, 0.95vw, 22px)` |

- Below 560px the narrow rules of §11 take over: result 28px, long 16px, error
  18px, keys 44px. The clamps above govern 560px and wider.
- These are CSS functions, not tokens: no new custom property, and §13 holds.
  The 44px target floor and the 48px key floor do not scale.
- At 1440px the result is 51.8px and a key label 15.1px; at 1920px, 69px and
  20.2px; at 2560px the caps apply: 72px and 24px.
- Above the caps the extra space goes to key width and to the padded area around
  the type, not to larger type. That is deliberate: the readout stops growing
  when it is already the largest thing on the page.

### 11.2 Verification

Checked by hand in a browser; no automated test covers layout. Sizes are **browser
viewport** sizes (a 900px-tall window gives about 813px of viewport).

| Viewport | Mode | Expected |
| --- | --- | --- |
| 1440 × 900 | Standard | Full width; no scroll on the calculator; keys about 83px tall and about 250px wide; result 51.8px. History list fills the aside and scrolls on its own. |
| 1440 × 900 | Scientific | No scroll; keys at about the 48px floor. |
| 1280 × 720 | Standard | No scroll; keys at the 48px floor (minimum is 638). |
| 1024 × 900 | Standard and Scientific | Two columns; no scroll; history aside at its 280px floor. |
| 1920 × 1080 | Standard | Full width used; aside 422px; keys about 348px wide and 91px tall; result 69px; no scroll; history list scrolls in place. |
| 1920 × 1080 | Programmer | No scroll; keys 105px; ladder 368 × 560px, 8 bits a row at 44 × 69px; controls on one row. |
| 1440 × 900 | Programmer | No scroll; keys 74px; ladder 368 × 560px, 8 bits a row at 44 × 69px. |
| 1366 × 768 | Programmer | No scroll, 6px of slack — the split minimum is 675px of viewport. 16 bits a row (short window), ladder 188 × 560px at 44 × 34px; keys 49px. |
| 1280 × 720 | Programmer | Scrolls by about 42px: 633px of viewport is below the 675px minimum. |
| 1000 × 900 | Programmer | Below 1280px the stacked layout applies and scrolls; keys 48px. |
| 2560 × 1440 | Standard | Full width used; aside 480px; result at its 72px cap; key labels at 24px; no scroll. |
| 1366 × 681 (768px window) | Scientific | Calculator scrolls; keys at the floor; nothing clips. Known limit, §2.1.1. |
| 900 × 700 (one column) | Any | Keys at 48px; calculator scrolls past the keypad to the history; history list capped at 240px and scrolls. |
| 390 × 844 | Any | Keys at 44px; bit cells 32 × 36px; no horizontal scroll. |
| Any, 200% zoom | Standard | Keypad gives up its spare height first, then the calculator scrolls; no clipped key, no overlapping strip. |

- Also check, at ≥1000px: switching modes does not move the display's top edge or
  the `=` key's position within the pad; the history list keeps its scroll
  position when the pane changes height; with 50 history rows the keys stay in the
  48–100px band and the list scrolls rather than the calculator (§2.1); and at
  1920px and above the keys widen without the labels becoming visibly
  out of proportion (§11.1).

---

## 12. Copy deck

| Element | Copy |
| --- | --- |
| Document title | `Calculator — {brand}` |
| `h1` | `Calculator` |
| Tabs | `Standard`, `Scientific`, `Programmer` |
| Tablist label | `Calculator mode` |
| Display accessible names | `Expression`, `Result` |
| Memory strip label | `Memory` |
| Memory keys | `MC`, `MR`, `M+`, `M−`, `MS` |
| Memory set marker | `M` |
| Scientific strip label | `Scientific controls` |
| `2nd` | `2nd` |
| Angle degrees / radians / gradians | `DEG` / `RAD` / `GRAD` |
| `Ans` | `Ans` |
| Percent key | `%` |
| Base group label | `Input base` |
| Base row labels | `HEX`, `DEC`, `OCT`, `BIN` |
| Width group label | `Word size` |
| Width segments | `BYTE`, `WORD`, `DWORD`, `QWORD` |
| Signed control | `Signed values` |
| Width tag | `{WIDTH} · signed` / `{WIDTH} · unsigned` |
| Bit group label | `Bits` |
| Bit cell name | `Bit {n}` |
| History title | `History` |
| Clear history | `Clear history` |
| History empty | `No calculations yet.` |
| History row name | `Use the result {result} from {expression}` |
| Keypad label | `Keys` |
| Backspace key name | `Backspace` |
| Clear entry key name | `Clear entry` |
| Clear key name | `Clear` |

Error and notice copy come from requirements §7; this deck does not repeat it.

---

## 13. CSS contract

Classes and hooks the implementation must provide, all scoped under
`.calculator`:

```
.calc-tabs .calc-tab
.calc-layout .calc-main
.calc-display .calc-display-head .calc-tag
.calc-base-rows .calc-base-row .calc-base-label .calc-base-value
.calc-expression .calc-result .calc-notice
.calc-width-row .calc-segmented .calc-signed
.calc-controls .calc-strip .calc-fnpad
.calc-wordops
.calc-keypad .calc-key .calc-key--digit .calc-key--op .calc-key--equals
.calc-key--muted .calc-key--disabled
.calc-bits .calc-bit .calc-bit--set .calc-bit--disabled
.calc-history .calc-history-head .calc-history-title .calc-history-list
.calc-history-row .calc-history-empty
.calc-announcer            visually hidden
```

- No new custom properties; grid columns come from `data-cols`, and spanning
  keys from `data-span`. Reuse the existing tokens.
- Keypad and strips use CSS grid, not flex hacks, so key widths stay equal.
- The history list is a real `<ol>`; rows are `<li><button>`.
- Width: `main.calculator` carries no `max-width`; the layout grid is
  `minmax(0, 1fr) clamp(280px, 22vw, 480px)` at ≥1000px; keypad columns are
  `1fr`; the type clamps of §11.1 are the only width-dependent sizes (§11.1).
- Mode hook: `#calc-panel[data-mode]` carries `standard`, `scientific`, or
  `programmer`. The template ships `standard`; `renderShell` keeps it current.
  CSS uses it only for the Programmer split (§6.6). No other rule reads it.
- Height chain (§2.1), in order: `main.calculator` flex column →
  `.calc-layout { flex: 1 1 auto }` with `grid-template-rows: minmax(min-content, 1fr)`
  at ≥1000px → `#calc-panel { flex: 1 1 auto }` → `#calc-keypad { flex: 1 1 auto }`
  with `grid-auto-rows: minmax(48px, 1fr)`. Fixed chrome is `flex: 0 0 auto`. The
  history list takes `height: 0` so its content cannot set the row floor.
- Layout is CSS only. Two DOM hooks belong to this contract: the
  `.calc-controls` wrapper in the template (§6.6) and `data-mode` on
  `#calc-panel`, which `renderShell` keeps current. JavaScript reads no layout
  except the bit-ladder column count on a keypress (§6.5).

---

## 14. Mockup

`docs/design/calculator.html` shows eight static frames:

1. Standard at full frame width, drawn one viewport tall (880px) with the pad stretched.
2. Scientific at full frame width, same height, function pad in place.
3. Scientific at 760px with history stacked.
4. Scientific at 360px.
5. Programmer at DWORD, unsigned, HEX input, with bits above the width disabled.
6. Programmer with the truncation notice, BIN input.
7. Standard error state with the error copy and an active keypad.
8. Programmer in dark theme at QWORD, signed.

A second page, `docs/design/calculator-layout.html`, is the one to open when
checking this document's layout rules. It holds seven frames at fixed viewport
sizes — 1440 × 900 Standard, Scientific and Programmer; 1920 × 1080 and
1366 × 768 Programmer; 1000 × 900 Programmer and Standard — built from the markup
the app actually renders and from the calculator block of `app.css`, with `vw`
swapped for `cqw` and `@media` for `@container` so a frame measures like a window.
Frame height is the viewport height, so a frame that overflows scrolls inside
itself exactly as the app does.

The mockup is reference material, not source. It carries no behaviour beyond
static states.

Frames 1 and 2 carry `.frame--fit` and are drawn at one viewport height, so they
show the height contract of §2.1: stretched key rows and a scrolling history list.
Their type clamps use `cqw` against the frame instead of `vw` against the window,
because a frame is not a viewport; the formula and the numbers are those of §11.1.
Frames 5, 6, and 8 carry `data-mode="programmer"` and are drawn at content height,
so their key rows sit at the floor. Their frame width (1180px) is below the split,
so they show the stacked panel with the six-column pad; the split itself is shown
in `calculator-layout.html` at 1440, 1366, and 1920.
