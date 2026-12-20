# Calculator — frontend architecture and modules

Status: ready for implementation.
Behaviour: `docs/requirements/calculator-app.md`. Interface:
`docs/ui/calculator.md`.
This document owns the module boundaries, the state shape, and the internal
contracts. The requirements document owns every numeric rule and every copy
string; do not restate them here.

App path: `/apps/calculator`. Blueprint package `backend/apps/calculator`,
slug `calculator`.

---

## 1. Shape

The app is client-side only. The backend adds one authed page route and one
registry entry; there is no API, no settings key, and no data-model change.

```
backend/apps/calculator/__init__.py       SLUG, NAME, DESCRIPTION
backend/apps/calculator/blueprint.py      GET /apps/calculator -> page only
frontend/templates/apps/calculator.html   extends app_base.html; hooks only
frontend/static/js/apps/calculator/
  codes.js        error and notice code vocabulary
  expr.js         tokenizer, parser, evaluator, number formatting (Number)
  programmer.js   BigInt engine, base formatting, conversions
  keys.js         per-mode key tables: label, action, keyboard, a11y name
  state.js        app state, mode/memory/history transitions, persistence
  render.js       DOM writes only
  index.js        wiring, keyboard, roving focus, tabs, storage scheduling
frontend/static/img/apps/calculator.svg
frontend/static/css/app.css               app block, scoped under .calculator
```

Dependency direction is acyclic and one-way:

```
index -> render, state, keys, codes, storage
state -> expr, programmer, codes, storage
render -> keys, expr, programmer, codes
expr, programmer, keys, codes -> (nothing)
```

- `expr.js` and `programmer.js` never import each other and never touch the DOM.
- `state.js` is the only module that converts between the two numeric towers.
- `render.js` never mutates state and never evaluates. It may call
  `expr.formatNumber()` and `programmer.formatBase()` because both are pure.
- `index.js` is the only module that reads the DOM or adds listeners.
- `storage.js` is the existing shared helper (`frontend/static/js/storage.js`);
  no new storage access path.

### Modularization decision

Seven modules, each justified by a named trigger:

| Module | Trigger |
| --- | --- |
| `expr.js` | two modes share one evaluator; must be testable without a DOM |
| `programmer.js` | different numeric tower (`BigInt`); own grammar |
| `keys.js` | three keypads and one keyboard map from one source, no drift |
| `state.js` | one place that owns transitions and persistence |
| `render.js` | DOM confined to one module, matching `timezone/render.js` |
| `codes.js` | shared error/notice vocabulary; prevents string drift |
| `index.js` | the wiring entry point the template loads |

No shared `format.js`: double formatting lives in `expr.js`, base formatting in
`programmer.js`. A third path would have no caller that both could not serve.

---

## 2. `codes.js`

```js
export const ERR = Object.freeze({
  DIV_ZERO: "div_zero",
  DOMAIN: "domain",
  OVERFLOW: "overflow",
  SYNTAX: "syntax",
});

export const NOTICE = Object.freeze({
  TOO_LARGE: "too_large",
  NOT_INTEGER: "not_integer",
  OUT_OF_RANGE: "out_of_range",
  TRUNCATED: "truncated",
});

export const ERROR_MESSAGES = { ... };   // code -> display copy
export const NOTICE_MESSAGES = { ... };  // code -> copy, with {placeholders}
```

- Every result that can fail is `{ok: true, ...}` or `{ok: false, code}`.
- Copy strings are the requirements §7.1 and §7.2 strings verbatim;
  `NOTICE_MESSAGES` entries are functions of their parameters when a placeholder
  exists.
- A code is never reused for a second meaning.
- Adding a code requires a requirements table row and a test.

---

## 3. `expr.js` — Standard and Scientific

### State it owns

```js
{
  text: "",        // the expression as typed, display glyphs included
  value: null,     // last successful result as a double, or null
  error: null,     // an ERR code, or null
  status: "empty"  // "empty" | "entering" | "result" | "error"
}
```

The module is pure: every function returns a new record and never mutates its
argument. `state.js` stores the returned record.

### PROVIDES

```js
export function createInput()
export function press(input, key, options)          // key: a keys.js key record
export function backspace(input)
export function clear()
export function evaluate(input, options)             // options.angle
export function formatNumber(x)
export function displayExpression(text)
```

| Function | Purpose | Parameters | Returns | Side effects |
| --- | --- | --- | --- | --- |
| `createInput` | empty input | — | input record | none |
| `press` | apply one key | input; key record; `{angle}` | new input record | none |
| `backspace` | delete the last token or digit | input | new input record | none |
| `clear` | reset to empty | — | input record | none |
| `evaluate` | parse and evaluate | input; `{angle}` | `{input, ok, code?}` with `value` on success | none |
| `formatNumber` | double → display text | finite double | string per requirements §4.4 | none |
| `displayExpression` | typed text → display text | string | normalised string (`*`→`×`, `/`→`÷`, `sqrt`→`√`) | none |

`press` accepts only key records whose `action` is in `ACTIONS`; an unknown
action throws, because a dead button is a programming error, not a user error.

**Preconditions:** the input record is one returned by this module.
**Postconditions:** `text` is at most `MAX_EXPRESSION_TOKENS` tokens and the
current literal is at most `MAX_ENTRY_DIGITS` digits.
**Errors:** `evaluate` returns `{ok:false, code}` with a §7.1 code; it never
throws for user input.
**Resources:** none. **Concurrency:** none; single-threaded.

Verification: `tests/js/calculator/expr.test.js`.

---

## 4. `programmer.js` — Programmer

### State it owns

```js
{
  acc: null,        // BigInt pattern or null
  entry: null,      // BigInt pattern or null
  pending: null,    // operator id or null
  base: "dec",      // "hex" | "dec" | "oct" | "bin" (input base, session only)
  width: 64,        // 8 | 16 | 32 | 64
  signed: true,
  error: null,      // an ERR code or null
  notice: null      // a NOTICE code or null
}
```

### Invariants

- `acc` and `entry` are `null` or a non-negative `BigInt` less than `2^width`.
- `pending` is one of the operator ids or `null`.
- `base` and `width` are always one of the enumerated values.
- `error` and `notice` are never both non-null; setting one clears the other.

### PROVIDES

```js
export const WIDTHS = [8, 16, 32, 64];
export const BASES = ["hex", "dec", "oct", "bin"];
export function createState()
export function digit(state, ch)        // '0'..'F'
export function operator(state, op)
export function equals(state)
export function unary(state, op)        // 'not' | 'neg'
export function flipBit(state, index)   // 0..63
export function setBase(state, base)
export function setWidth(state, width)
export function setSigned(state, signed)
export function clearEntry(state)
export function clearAll(state)
export function interpret(state, value) // pattern -> signed BigInt
export function patternFrom(value, width)          // BigInt -> masked pattern
export function formatBase(value, base, width, signed)
export function toNumber(value, width, signed)     // -> {ok, value} | {ok:false, code}
export function fromNumber(x, width)               // -> {ok, value} | {ok:false, code}
export function activeValue(state)                 // entry ?? acc ?? 0n
```

| Function | Purpose | Returns | Errors |
| --- | --- | --- | --- |
| `digit` | append one digit in the current base | new state | ignores a digit invalid in the base; no error |
| `operator` | apply a pending operator, then set the new one | new state | `div_zero` when the pending operation divides by zero |
| `equals` | apply the pending operator and finish | new state | `div_zero` |
| `unary` | `not`/`neg` on the active value | new state | — |
| `flipBit` | toggle one bit of the active value | new state | out-of-width index is ignored |
| `setWidth` | re-mask and record `truncated` when a bit is lost | new state | — |
| `interpret` | two's-complement value of a pattern | BigInt | — |
| `formatBase` | one base row | string per requirements §5.2 | — |
| `toNumber` | Programmer value → double, safe integers only | `{ok, value}` or `{ok:false, code:TOO_LARGE}` | — |
| `fromNumber` | double → pattern if it fits the width | `{ok, value}` / `{ok:false, code:NOT_INTEGER|OUT_OF_RANGE}` | — |

`operator`, `equals`, and `unary` apply the requirements §5.3 rules; this
document does not repeat them. Division and `Mod` use `interpret()` on both
operands when `signed` is true, and the raw pattern when false.

**Postconditions:** every returned `acc`, `entry`, and result is masked.
**Errors:** `div_zero` sets `error` and leaves `acc` and `pending` unchanged;
the next digit clears the error.
**Resources:** none. **Concurrency:** none.

Verification: `tests/js/calculator/programmer.test.js`.

---

## 5. `keys.js`

```js
export const ACTIONS = Object.freeze({
  DIGIT: "digit", DOT: "dot", OPERATOR: "operator", EQUALS: "equals",
  CLEAR: "clear", CLEAR_ENTRY: "clear_entry", BACKSPACE: "backspace",
  NEGATE: "negate", PERCENT: "percent", FACTORIAL: "factorial",
  SQUARE: "square", RECIPROCAL: "reciprocal", POWER: "power", SQRT: "sqrt",
  EXP: "exp", PAREN_OPEN: "paren_open", PAREN_CLOSE: "paren_close",
  CONST_PI: "const_pi", CONST_E: "const_e", ANS: "ans",
  SIN: "sin", COS: "cos", TAN: "tan", INV: "inv", ANGLE: "angle",
  LN: "ln", LOG10: "log10", MEMORY: "memory",
  BITWISE: "bitwise", SHIFT: "shift", MOD: "mod",
  BASE: "base", WIDTH: "width", SIGNED: "signed", FLIP_BIT: "flip_bit",
});

export const KEYS = {
  standard: [ /* rows of key records */ ],
  scientific: [ /* rows */ ],
  programmer: [ /* rows */ ],
};
export const KEY_BY_ID = { ... };
export function keyForEvent(mode, event, inv)  // -> key record | null
export function keypadColumns(mode)            // 4 | 5 | 5
```

A key record:

```js
{
  id: "seven",             // unique across every mode
  label: "7",
  name: "7",               // accessible name; required when label is a glyph
  action: ACTIONS.DIGIT,
  arg: "7",
  key: "7",                // KeyboardEvent.key, optional
  alt: true,               // requires Alt (mode tabs only)
  baseGate: ["hex","dec","oct","bin"],  // optional, digit keys only
  width: 1,                // grid columns occupied, default 1
  rowSpan: 1,              // grid rows occupied, default 1
  tone: "accent" | "danger" | null,
}
```

Rules:

- `id` is unique within a mode. Standard and Scientific share their numeric
  pad records, so the same id appears in both modes and names the same key.
- Every `action` exists in `ACTIONS`. `KEY_BY_ID` is built once from `KEYS`.
- Within a mode, no two keys share the same `key` value.
- A digit key carries `baseGate`; the renderer and the keyboard path both read
  it, so a disabled key cannot be typed.
- `INV`, `ANGLE`, `SIGNED`, `BASE`, and `WIDTH` keys carry a pressed or selected
  state; their record also carries `pressed(state)` returning a boolean.
- Labels are display glyphs; `name` is the spoken name. Keys whose label is a
  word (`Mod`, `AND`, `BYTE`) set both to the same text.

Verification: `tests/js/calculator/keys.test.js` asserts uniqueness, action
existence, keyboard uniqueness, and that every digit key's `baseGate` matches
requirements §5.5.

---

## 6. `state.js`

### App state

```js
{
  mode: "standard",                 // standard | scientific | programmer
  angle: "deg",                     // deg | rad | grad
  expr: <expr.js input>,            // shared by Standard and Scientific
  prog: <programmer.js state>,
  ans: {expr: null, prog: null},    // per tower
  memory: null,                     // {mode, value: string, width?}
  history: {standard: [], scientific: [], programmer: []},
  notice: null,                     // {code, params} or null
  inv: false,                       // Scientific 2nd toggle, session only
  lastModeValue: {standard: null, scientific: null, programmer: null}
}
```

A history entry is `{expression: string, result: string, value: string,
width?: number}`. `value` is the exact representation: `Number.prototype.toString()`
for the double tower, the decimal `interpret()` string for Programmer.

### PROVIDES

```js
export function createState(persisted)
export function press(state, key)            // dispatch by key.action
export function setMode(state, mode)
export function setAngle(state, angle)
export function setWidth(state, width)
export function setSigned(state, signed)
export function setBase(state, base)
export function flipBit(state, index)
export function memoryAction(state, which)   // which: "ms"|"mr"|"m+"|"m-"|"mc"
export function reuseHistory(state, mode, index)
export function clearHistory(state)
export function displayModel(state)          // read-only strings for render.js
export function persistRecord(state)         // the JSON record
export function restore(persisted)           // validated defaults + state
```

| Function | Guarantees |
| --- | --- |
| `press` | Mutates `state` through the engine that owns the mode; pushes one history row only when a pending operation was applied on `=`; sets `notice` only through §3.5/§3.6/§5.6 rules; never renders |
| `setMode` | Carries the value per requirements §3.5; keeps each mode's last value and history; clears `notice`; resets `inv` |
| `memoryAction` | Converts per requirements §3.6; a refused conversion sets the notice and changes nothing |
| `reuseHistory` | Copies the exact string into the current mode's entry; a lossy width change follows `setWidth` rules |
| `displayModel` | Returns plain strings and flags: `expression`, `result`, `baseRows`, `statusText`, `noticeText`, `memorySet`, `bits`, `width`, `signed`, `base`, `mode`, `angle`, `inv`, `historyRows`. It never returns DOM nodes and never reads the DOM |

`displayModel` is the only bridge between state and rendering. `render.js`
receives it and writes text; it does not pick a mode's key set from state
itself.

**Errors:** every engine code maps to copy in `codes.js`; `state.js` never
builds an English sentence.
**Postconditions:** `history[mode].length ≤ 50`; `memory` is `null` or a valid
record; `mode`, `angle`, `width`, and `base` are always valid values.
**Verification:** `tests/js/calculator/state.test.js`.

---

## 7. `render.js`

```js
export function renderShell(elements, model, handlers)   // once per mode switch
export function renderDisplay(elements, model)           // result, expression, base rows, notice
export function renderHistory(elements, model, handlers)
export function renderPressed(elements, model)           // aria-pressed / selected / disabled
export function announce(elements, text)                 // the polite announcer
```

Rules:

- `renderShell` builds the keypad from `KEYS[mode]` once, then only
  `renderPressed` touches key state. No full rebuild per keystroke.
- `renderDisplay` is the per-key path: it writes the result, the expression
  line, the four base rows, the bit ladder, and the notice.
- `renderHistory` replaces only the history list; a new row may be prepended.
- All dynamic text uses `textContent`. `innerHTML` is forbidden.
- No element handler is attached here; `index.js` owns listeners through event
  delegation on the keypad container and the history list.
- `render.js` never reads `state.js`; everything it needs is in the model.
- Every write is idempotent: rendering the same model twice produces the same
  DOM and does not move focus.

**Resources:** no timers, no observers, no layout reads in `render.js`. The one
layout read in the app is `index.js` reading the bit ladder's rendered column count
on a keypress — the ladder is 8 columns stacked and 16 in the ≥1280px split
(`docs/ui/calculator.md` §6.5, §6.6) — so arrow keys follow the grid on screen.

Verification: manual browser checklist; DOM writes are asserted in
`tests/test_calculator.py` only for the server-rendered shell.

---

## 8. `index.js`

Responsibilities:

1. Build the `elements` map from the stable hooks in §10.
2. Load and validate the persisted record, create state, render the shell.
3. Delegate clicks on the keypad, tabs, history, bit ladder, and mode controls.
4. Handle `keydown` on the document with the text-input guard and the
   `keys.js` map.
5. Implement roving `tabindex` and arrow movement inside the keypad grid.
6. Schedule one `storage.js` write per frame after a persisted field changes.
7. Announce a result once after `=` and once per error; never on a digit.
8. Move focus: after a mode switch, focus the active tab; after the keypad
   re-renders, restore focus to the key with the same `id` when it still
   exists, else the grid container.

Ordering rules:

- `press` → `renderDisplay` → `renderHistory` (only if the history changed) →
  `renderPressed` → schedule persist. Rendering is synchronous; there is no
  async producer, so no stale-response guard is needed.
- A key that only changes presentation (`INV`, `ANGLE`, `BASE`) skips the
  history render.
- The roving tabindex state is held in `index.js`, not in the model.

---

## 9. Persistence

`STORAGE_KEY = "webtools:calculator:state"`, through the existing
`storage.get(key)` and `storage.set(key, value)` helpers.

- `restore()` reads once at startup, validates field by field, and returns state
  plus a `storageOk` flag.
- `persist()` serialises `persistRecord(state)` and writes. A failure is silent;
  `storageOk` only disables the write path.
- The record and its validation rules are in requirements §6. This document fixes
  only the call sites: one read at startup, one coalesced write per frame after a
  persisted change, plus a flush on `pagehide` and on `visibilitychange` to
  `hidden`.
- History, `inv`, and the input base are not persisted.
- The record is not exported by the portal; nothing under `data/` changes.

---

## 10. Stable DOM hooks

These ids and data attributes are the test and render contract:

```
#calc-tabs, #calc-tab-standard, #calc-tab-scientific, #calc-tab-programmer
#calc-panel, #calc-expression, #calc-result, #calc-announcer, #calc-notice
#calc-memory-marker, #calc-angle, #calc-fnpad, #calc-wordops
#calc-keypad, #calc-history, #calc-history-empty, #calc-clear-history
#calc-base-rows, #calc-base-hex, #calc-base-dec, #calc-base-oct, #calc-base-bin
#calc-base-row-hex, #calc-base-row-dec, #calc-base-row-oct, #calc-base-row-bin
#calc-width, #calc-width-byte, #calc-width-word, #calc-width-dword, #calc-width-qword
#calc-signed, #calc-bits
[data-key="<id>"] on every key button, including the memory keys `mc`, `mr`,
`m+`, `m-`, `ms`
[data-bit="<n>"] on every bit-ladder cell
```

- The template renders the tabs, the display shell, the notice, the memory
  strip, and empty containers. `index.js` fills the function pad, the keypad,
  the word-ops strip, the base rows, the width/signed controls, and the bit
  ladder.
- The ids above are therefore split into two groups: template-owned
  (`#calc-tabs`, `#calc-tab-*`, `#calc-panel`, `#calc-expression`,
  `#calc-result`, `#calc-announcer`, `#calc-notice`, `#calc-memory-marker`,
  `#calc-history`, `#calc-history-empty`, `#calc-clear-history`) and
  runtime-owned (every other id and every `data-*` hook). The pytest page test
  asserts only the template-owned group; the node tests assert the key tables
  that produce the runtime hooks.
- The display region is server-rendered with `0` so the page is never blank.
- `#calc-result` is an `<output aria-live="off">`; `#calc-announcer` is visually
  hidden.

---

## 11. Blueprint, template, and styles

- `backend/apps/calculator/blueprint.py`: `bp = Blueprint("calculator", __name__,
  url_prefix="/apps/calculator")`; one route
  `@bp.get("", strict_slashes=False) @auth.login_required` rendering
  `apps/calculator.html` with `app_name`, `app_slug`, `app_icon`.
- No `/api/` route exists. A request to `/apps/calculator/api/...` therefore
  follows the portal's normal 404 path; there is nothing to secure beyond the
  page route.
- Registry entry in `backend/apps/__init__.py`:
  `slug="calculator"`, `name="Calculator"`,
  `description="Standard, scientific, and programmer calculator."`.
- Icon: `frontend/static/img/apps/calculator.svg`, derived by
  `backend/apps/icons.py`.
- Template extends `app_base.html`, supplies only the content and
  `<script type="module" src="/static/js/apps/calculator/index.js">`.
- Styles: one block appended to `app.css`, every selector scoped under
  `.calculator`. No inline script, no `<style>`, no `style=` attribute.

### Implementation order

Two increments, one page, the same contracts:

1. **Standard + Scientific**: page, registry entry, icon, `expr.js`, `keys.js`
   (two tables), `state.js`, `render.js`, `index.js`, persistence, history.
2. **Programmer**: `programmer.js`, the programmer key table, base rows, width
   and signed controls, bit ladder, and the conversion rules.

The split only sequences the work. Do not ship a Programmer tab that does
nothing: either both increments land or the tab is absent until the second.
Programmer details are settled in requirements §3.4, §5, and §7.2 and can be
reviewed again before that increment without changing the Standard/Scientific
contracts.

---

## 12. Verification map

| Clause | Proof | Test |
| --- | --- | --- |
| `expr` precedence, percent, functions, errors | host unit | `expr.test.js` |
| `expr` number formatting and limits | host unit | `expr.test.js` |
| `programmer` masking, bases, signed, div/mod, shifts | host unit | `programmer.test.js` |
| `programmer` conversions and width truncation | host unit | `programmer.test.js` |
| `keys` uniqueness, action existence, base gating | host unit | `keys.test.js` |
| every error and notice code has exactly one message; no unused code | host unit | `codes.test.js` |
| `state` mode carry, memory, history cap, restore | host unit | `state.test.js` |
| page auth, template, icon, module load, no inline code | pytest | `tests/test_calculator.py` |
| engine suites run in the project check | pytest wrapper | `tests/test_calculator_engine.py` |
| keyboard, focus, announcements, layout, dark theme | manual | requirements §10.20–22 |
| persistence across reload, blocked storage | manual | requirements §10.19 |

Node suites live in `tests/js/calculator/`. A root `package.json` with
`{"private": true, "type": "module"}` makes the engine modules explicit ESM for
Node; the browser is unaffected. Minimum Node is 22. `node --test` is run with
explicit file paths from the pytest wrapper, not a bare directory argument.
