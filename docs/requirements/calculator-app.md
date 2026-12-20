# Calculator app — requirements

Status: ready for implementation.
App: `/apps/calculator`, rendered inside the existing `app_base.html` shell.
Interface design: `docs/ui/calculator.md`.
Module contracts: `docs/architecture/calculator-frontend.md`.
Mockup: `docs/design/calculator.html`.

---

## 1. Goal and scope

A calculator with the three modes Windows Calculator offers: **Standard**,
**Scientific**, and **Programmer**. One page, one keyboard, one display. The
mode changes which keys exist and how numbers are held, never the page shell.

### In scope

- Three modes with a persistent mode selection.
- Expression input with operator precedence in Standard and Scientific.
- Scientific functions, angle units, constants, memory, and `Ans`.
- Programmer base input and display (HEX/DEC/OCT/BIN), word sizes
  (BYTE/WORD/DWORD/QWORD), signed and unsigned interpretation, bitwise
  operators, shifts, and a clickable 64-bit ladder.
- Session history, per mode, with click-to-reuse.
- Keyboard operation and a roving-focus keypad.
- Persisted mode, angle unit, word size, signed flag, and memory register in
  browser storage.
- Error states, notices for lossy mode/width switches, and a narrow-screen
  layout.

### Explicit non-goals

- No unit converter, currency, date calculation, graphing, or history tape that
  survives a reload.
- No expression variables, user-defined functions, or programming.
- No arbitrary-precision decimals. Standard and Scientific use IEEE-754 doubles
  and display 16 significant digits. The limits are documented in §5.4.
- No fraction, complex, matrix, or statistical modes.
- No server-side arithmetic, no API, no new endpoint, no `data/settings.json`
  key.
- No custom themes, key remapping, or sound.
- No clipboard button; the result text stays selectable so the browser's own
  copy works.
- No RPN entry.

### Constraints

- Browser only: HTML, CSS, ES modules. No framework, no bundler, no CDN, no new
  dependency.
- Portal CSP: no inline `<script>`, no `<style>` block, no `style=` attribute in
  the served template.
- The page is a normal portal page, not an html-render tool iframe, so
  `localStorage` is available through `frontend/static/js/storage.js`. The app
  must stay usable when storage is blocked or full.
- 320 px width must not scroll the page horizontally.
- Only the existing design tokens. No new colour, radius, or shadow token.

---

## 2. Modes

| Mode | Numeric tower | Input model | Keys |
| --- | --- | --- | --- |
| Standard | IEEE-754 double | expression + precedence | digits, `+ − × ÷`, `%`, `±`, `C`, `CE`, `⌫`, memory, `Ans` |
| Scientific | IEEE-754 double | expression + precedence | Standard's keys plus `x^y`, parentheses, `x²`, `√`, `1/x`, `n!`, `EXP`, trig, `ln`, `log₁₀`, `π`, `e`, angle unit, `2nd` |
| Programmer | BigInt pattern, width-bound | immediate execution | hex digits, `+ − × ÷`, `Mod`, `AND`, `OR`, `XOR`, `NOT`, `Lsh`, `Rsh`, `±`, `C`, `CE`, `⌫`, base rows, width, signed toggle, bit ladder |

The keypad in `docs/ui/calculator.md` is the complete key list for each mode. A
keyboard binding exists only for a key the current mode shows.

`2nd` swaps `sin`/`cos`/`tan` for `sin⁻¹`/`cos⁻¹`/`tan⁻¹`. It is a toggle with a
pressed state; it resets to off when the mode changes.

Mode is switched by three tabs. The last mode is persisted.

Standard and Scientific share one expression and one result: a switch between
them keeps the expression in progress. Programmer keeps its own value. That is
the "previous state" a refused carry returns to.

---

## 3. Functional flows

### 3.1 Page load

1. The page renders the mode from storage, or Standard when storage is empty,
   unreadable, or invalid.
2. Angle unit, word size, signed flag, and the memory register are restored from
   the same record; each field is validated independently and falls back to its
   default (`deg`, `64`, signed, empty).
3. The display shows `0`, the expression line is empty, and the keypad is
   active.
4. History is empty on every load; it is session-only.
5. The calculator makes no request. The shell's own palette fetch is unchanged;
   the app adds no API call and has no loading state.

### 3.2 Enter and evaluate (Standard and Scientific)

1. Digits and `.` append to the current number literal. A second `.` in the same
   literal is ignored.
2. An operator appends `+ − × ÷` or the pending function to the expression. A
   `−` pressed where an operand is expected is unary minus; `+`, `×`, `÷`, and
   `^` pressed there are ignored.
3. A function key pressed when the expression ends with an operand wraps that
   operand: typing `30` then `sin` gives `sin(30)`, and `2+3` then `sin` gives
   `2+sin(3)`. Pressed where an operand is expected, it inserts `sin(`.
4. `±` toggles a leading minus on the number literal in progress. When no
   literal is in progress, it negates the current result and starts a new
   expression with that negated value. It never inserts `--`; a second press
   removes the minus.
5. `CE` clears the number literal in progress and leaves the rest of the
   expression. With no literal in progress it does nothing.
6. Pressing `=` parses and evaluates the whole expression.
7. On success the result replaces the expression in the display, the expression
   line retains the evaluated expression followed by `=`, and the result becomes
   `Ans`. A further digit starts a new expression; a further operator continues
   from the result.
8. A second `=` with nothing typed since the last evaluation does nothing: it
   writes no history row and leaves the display unchanged.
9. On failure the display shows the error message (§7), the expression is kept,
   and no history entry is written.
10. Operator precedence applies as defined in §4.1. Standard and Scientific are
   the same evaluator; the extra keys only build the same expression tree.

### 3.3 Scientific toggles

- `2nd` changes the three trig keys in place and sets `aria-pressed="true"`.
- The angle control cycles DEG → RAD → GRAD and is persisted.
- `EXP` appends `×10^` as part of the current literal: `2 EXP 3` is `2000`.

### 3.4 Programmer entry and evaluation

1. Values are BigInt patterns masked to the selected width. Every operation
   result is masked before it is stored.
2. The display shows four base rows for the same pattern. The selected input
   base is used for digit entry; the other rows are read-only.
3. Binary operators are immediate: pressing a second operator applies the first.
   There is no expression line and no precedence.
4. `=` applies the pending operator to the accumulator and the entry and leaves
   the result as the accumulator. It writes one history row only when an
   operator was applied. With no pending operator it leaves the value unchanged
   and writes no row.
5. A digit pressed after `=` starts a new entry and clears the accumulator.
6. Changing the base does not change the pattern. Changing the width re-masks
   the accumulator and entry; if any bit is lost, the notice line says
   `Value truncated to {width} bits.`
7. `NOT`, `±`, and every binary operator keep the value inside the width.
8. Division and `Mod` interpret operands per the signed flag, truncate toward
   zero, and report a divide-by-zero error when the divisor is zero.
9. `Lsh` and `Rsh` take the next entered number as the shift count. Pressing an
   operator, `=`, or a unary key immediately after a shift operator applies the
   pending shift with a count of `0` and leaves the value unchanged.

### 3.5 Mode switch

Switching modes carries the last result when it is representable; otherwise it
keeps the target mode's value and shows a notice. Standard and Scientific share
one value, so a switch between them never fails and never notifies.

| From → To | Rule | Failure code |
| --- | --- | --- |
| Programmer → Standard/Scientific | `v = signed ? two's-complement(pattern) : pattern`. Carry when `Number.isSafeInteger(Number(v))` | `too_large` |
| Standard/Scientific → Programmer | Carry when `Number.isSafeInteger(x)`. A non-integer fails; an integer outside `-2^(w-1) ≤ x ≤ 2^w − 1` fails | `not_integer` or `out_of_range` |
| Programmer → Programmer at a different width | Re-mask the pattern. A lost set bit still carries, with the `truncated` notice | none |
| Standard/Scientific → Standard/Scientific | No conversion; the shared value is kept | none |

- A carried negative value becomes its two's-complement pattern.
- A non-integer never carries into Programmer.
- The notice line is `role="status"` and clears on the next keystroke or mode
  switch. It never blocks input.
- History is kept per mode across switches; entries are not converted.
- Copy and placeholders for every code are in §7.2. `{mode}` renders
  `Standard` or `Scientific`; `{width}` renders the bit count `8`, `16`, `32`,
  or `64`.

### 3.6 Memory

One register, shared across modes, tagged with the mode and width that wrote it.

| Key | Behaviour |
| --- | --- |
| `MS` | Store the current value and tag it |
| `MR` | Insert the stored value into the current display, converting per §3.5; on failure, notice and no change |
| `M+` | Add the current value to the register, after converting the register into the current mode |
| `M−` | Subtract the current value from the register, same conversion |
| `MC` | Clear the register |

- The register is persisted with the mode record.
- An `M` marker is visible whenever the register is set.
- Memory conversion never truncates silently: a lossy conversion is refused or
  reported with the §3.5 rule and its notice.
- The register stores the exact value string: `Number.prototype.toString()` for
  Standard/Scientific (round-trip exact, for example
  `0.30000000000000004`), and the decimal `interpret()` string plus width for
  Programmer. `MR` inserts that exact string, never the formatted display text,
  so repeated recall does not lose digits.
- `M+` and `M−` in Standard/Scientific apply double arithmetic to the exact
  double value, not to the 16-digit display text.

### 3.7 History

- One list per mode, newest first, capped at `HISTORY_LIMIT = 50`.
- A row displays the expression (Standard/Scientific) or
  `{accumulator} {op} {operand}` (Programmer) and `formatNumber(result)` or the
  base rendering, so the row reads the way the display read.
- The row stores the exact result string: `Number.prototype.toString()` or the
  decimal `interpret()` string plus width. Display and storage differ when the
  exact value has more than 16 significant digits or is exponential.
- Clicking a row inserts the exact string into the current entry, using §3.5
  when it comes from the other numeric tower or another width. A Standard or
  Scientific entry is inserted as a number literal, including exponential
  notation such as `1e+21`; the grammar accepts it (§4.1). It never re-evaluates
  the stored expression.
- **Clear history** empties the current mode's list.
- History is not persisted and is announced through the existing polite region.
- `=` with no pending operation writes no row (Standard §3.2, Programmer §3.4).

### 3.8 Keyboard

Keyboard input is always active except while a text input on the page has focus
(there are none today; the guard stays for future settings controls).

| Key | Action |
| --- | --- |
| `0`–`9` | digit; digits outside the current base are ignored in Programmer |
| `A`–`F` | hex digits, Programmer + HEX only |
| `.` | decimal point; ignored in Programmer |
| `+` `-` `*` `/` | operators |
| `^` | power (Scientific only); `XOR` (Programmer) |
| `(` `)` | parentheses (Scientific only) |
| `%` | percent (Standard and Scientific) |
| `!` | factorial (Scientific only) |
| `Enter` or `=` | evaluate |
| `Backspace` | backspace |
| `Escape` | clear all |
| `Delete` | clear entry |
| `<` `>` | `Lsh` / `Rsh` (Programmer) |
| `&` `|` `~` | `AND` / `OR` / `NOT` (Programmer) |
| `Alt+1` / `Alt+2` / `Alt+3` | Standard / Scientific / Programmer |
| `s` `c` `t` | sin / cos / tan (Scientific only) |
| `l` `g` `q` `p` `e` `n` | ln / log10 / √ / π / e / negate (Scientific only) |

- Shortcut keys never fire while a modifier other than `Alt` for mode switching
  is held, and never when the event target is an input, textarea, select, or
  `contenteditable` element.
- `Alt+1..3` calls `preventDefault` so the browser does not switch tabs.
- Letter shortcuts are mode-scoped: `s` `c` `t` `l` `g` `q` `p` `e` `n` are
  sin, cos, tan, ln, log10, √, π, e, and negate in Scientific only. In
  Programmer, `a`–`f` are hex digits in HEX and have no other meaning.

---

## 4. Numeric rules (Standard and Scientific)

### 4.1 Grammar and precedence

Parsed with a precedence parser. Highest to lowest:

| Level | Operators | Associativity |
| --- | --- | --- |
| 1 | postfix `²`, `⁻¹`, `!`, `%` | left, applies to the preceding atom |
| 2 | `EXP` (part of the number literal) | n/a |
| 3 | `^` | right |
| 4 | unary `−` | right |
| 5 | `×` `÷` | left |
| 6 | `+` `−` | left |

- `^` binds tighter than unary minus: `-2^2 = -4`.
- `2^3^2 = 512` (right-associative).
- Unary minus is also accepted before `(`, a function call, and a constant.
- A number literal accepts exponential notation directly: `1e+21`, `2.5e-7`.
  This is required so a history value stored with `Number.prototype.toString()`
  can be inserted and re-evaluated. It is distinct from the `EXP` key, which
  appends `×10^` to the literal in progress.
- An expression must be complete to evaluate: a trailing operator, an unclosed
  parenthesis, an empty pair of parentheses, or an empty expression is a syntax
  error.

### 4.2 Percent

`%` is postfix and context-sensitive, matching Windows:

| Context | Value |
| --- | --- |
| `A + B%` | `A + A × B / 100` |
| `A − B%` | `A − A × B / 100` |
| `A × B%`, `A ÷ B%` | `A × (B / 100)` |
| `B%` anywhere else | `B / 100` |

The rule is applied to the parsed tree, not to the keystroke order: the percent
node must be the whole right operand of `+` or `−` for the base rule, otherwise
it divides by 100.

### 4.3 Functions

| Key | Domain | Result |
| --- | --- | --- |
| `sin` `cos` `tan` | any finite value, angle unit applied | double |
| `sin⁻¹` `cos⁻¹` | `[-1, 1]` | angle in the current unit |
| `tan⁻¹` | any finite value | angle in the current unit |
| `ln` `log10` | `x > 0` | double |
| `√` | `x ≥ 0` | double |
| `x²` | any finite value | `x × x` |
| `x^y` | `x > 0`, or `y` an integer when `x < 0` | double; `0^0 = 1` |
| `1/x` | `x ≠ 0` | `1 / x` |
| `n!` | integer `0 ≤ n ≤ 170` | double |
| `EXP` | `|exponent| ≤ 308` | `mantissa × 10^exponent` |

- An out-of-domain argument is a domain error, never `NaN`.
- A result that is not finite is an overflow error, never `Infinity`.
- Angle conversion: DEG `× π / 180`, GRAD `× π / 200`; inverse functions divide
  by the same factor.
- Trig cleaning: for `sin` and `cos`, when `|argument| ≥ 1` and `|result| <
  1e-12`, the result is `0`. For `tan`, when `|cos(argument)| < 1e-12` it is a
  domain error; otherwise the same cleaning applies. Tiny arguments keep their
  real result.
- Trig outputs (`sin`, `cos`, `tan`, and the inverse functions) are rounded to
  15 significant digits before storage. This removes the double artefact that
  otherwise prints `sin(30°)` as `0.4999999999999999`. Non-trig values keep the
  full double and the 16-digit display rule.

### 4.4 Display format

`formatNumber(x)` is a pure function and the only place a double becomes text.

1. `x === 0`, including `-0`, renders `0`.
2. `|x| ≥ 1e16` or `0 < |x| < 1e-6` renders exponential:
   `d[.ddddddddddddddd]e±N`, at most 16 significant digits, trailing zeros
   trimmed, a sign always present on the exponent, and no zero padding
   (`1.5e-7`, `1.234567890123456e+21`).
3. Otherwise it renders fixed notation with at most 16 significant digits,
   trailing zeros after the decimal point trimmed, and no thousands separators.
4. `0.1 + 0.2` therefore displays `0.3`; the stored value stays
   `0.30000000000000004` and the next operation uses it.
5. No grouping separators anywhere, so a result can be selected and pasted.

The value used by the next operation is always the stored double, never the
formatted string.

### 4.5 Input limits

- A number literal is capped at `MAX_ENTRY_DIGITS = 32` digits (excluding sign,
  decimal point, and exponent). Further digits are ignored.
- An expression is capped at `MAX_EXPRESSION_TOKENS = 256`; further keys are
  ignored. The cap keeps a stuck key from growing state without bound.

---

## 5. Numeric rules (Programmer)

### 5.1 Representation

- A value is a `BigInt` pattern masked to the width: `v & ((1n << w) - 1n)`.
- Widths: `BYTE 8`, `WORD 16`, `DWORD 32`, `QWORD 64`. Default `QWORD`.
- The signed flag is a separate setting, default **on**.
- `interpreted(v) = signed && v ≥ 2^(w−1) ? v − 2^w : v`.

### 5.2 Display per base

| Base | Rendering |
| --- | --- |
| HEX | uppercase `0`–`F`, no leading zeros, no prefix |
| DEC | `interpreted(v)` in decimal when signed, the unsigned pattern when unsigned; a leading `-` when negative |
| OCT | uppercase digits `0`–`7`, no leading zeros |
| BIN | digits `0`/`1`, no leading zeros, one space every 4 bits from the right |

- Zero renders `0` in every base.
- The width and signed state are shown as text next to the base rows, for
  example `QWORD · signed`.
- No grouping separators in HEX, DEC, or OCT.

### 5.3 Operations

| Operator | Rule |
| --- | --- |
| `+` `−` `×` | unsigned BigInt math, then mask |
| `÷` | operands interpreted per the signed flag; truncate toward zero; divisor `0` is an error; result masked |
| `Mod` | same interpretation; BigInt remainder (sign follows the dividend); divisor `0` is an error; result masked |
| `AND` `OR` `XOR` | bitwise on the whole width, result masked |
| `NOT` | `(~v) & mask` |
| `±` | `(-v) & mask` |
| `Lsh n` | `(v << n) & mask` |
| `Rsh n` | logical shift right on the unsigned pattern: `v >> n` |
| shift count | the unsigned digit value of the entry; `n ≥ width` gives `0`; a negated count is a large unsigned value and therefore also gives `0` |

- Immediate execution: `2 + 3 × 4 =` gives `20`, because each operator applies
  on press. This is the mode's model and differs from Standard.
- Pressing an operator with no pending operator stores the current value.
- Pressing an operator twice replaces the pending operator.
- Pressing `=` with no pending operator leaves the value unchanged.
- Repeated `=` does not repeat the last operation.

### 5.4 Bit ladder

- One row per bit, 64 cells, group of 8 per row visually; highest bit first.
- Only bits below the current width are enabled. Disabled cells are visible,
  muted, and `aria-disabled="true"`.
- Clicking or pressing `Enter`/`Space` on a cell flips that bit of the current
  value.
- Arrow keys move between enabled cells.
- The ladder shows the exact pattern, so it is the ground truth when DEC shows a
  negative value.

### 5.5 Base input

- Input base is one of HEX/DEC/OCT/BIN, default DEC, held per session only.
- In HEX, `A`–`F` are digits. In OCT, `8` and `9` are disabled. In BIN, `2`–`9`
  and `A`–`F` are disabled.
- Disabled digit keys are visibly disabled and not focusable.
- Changing the input base never changes the value.
- A digit appended to a full-width pattern drops the high bits; this is a
  pattern write, not an error, and shows no notice.

### 5.6 Width change

- `BYTE`/`WORD`/`DWORD`/`QWORD` re-mask the current value.
- If the mask removes a set bit, show `Value truncated to {width} bits.`
- The signed flag does not change the pattern, only rendering and division
  interpretation.

---

## 6. Persistence

Key: `webtools:calculator:state`, through `storage.js`.

```json
{
  "v": 1,
  "mode": "standard",
  "angle": "deg",
  "width": 64,
  "signed": true,
  "memory": {"mode": "programmer", "value": "-1", "width": 64}
}
```

- `mode` ∈ `standard|scientific|programmer`; `angle` ∈ `deg|rad|grad`;
  `width` ∈ `8|16|32|64`; `signed` is a boolean; `memory` is `null` or an
  object with `mode`, a decimal `value` string, and an optional `width`.
- Unknown fields are ignored. Each invalid field falls back to its default
  without discarding the rest.
- Unparseable JSON falls back to the full default.
- Storage is written on every change to a persisted field, coalesced with one
  `requestAnimationFrame` when several change in the same frame. A flush also
  runs on `pagehide` and on `visibilitychange` to `hidden`, so closing or
  backgrounding the tab immediately after a mode switch still saves the mode.
- A storage failure is silent: the app keeps working with in-memory state.
- The record is not part of the portal's export/import; it is a browser
  preference, like the theme.

---

## 7. Errors and notices

### 7.1 Error messages

| Code | Trigger | Display copy |
| --- | --- | --- |
| `div_zero` | `÷ 0`, `Mod 0`, `0⁻¹` | `Cannot divide by zero` |
| `domain` | out-of-domain function argument, non-integer factorial, negative `n!` | `Invalid input for this function` |
| `overflow` | non-finite result, exponent beyond ±308, factorial above 170 | `The result is too large` |
| `syntax` | incomplete or malformed expression on `=` | `The expression is not complete` |

- Error copy replaces the result in the display, in the danger tone. It is
  announced once through `#calc-announcer`, which is `role="status"
  aria-live="polite"`. There is one announcer and one role; errors are not
  assertive.
- While in error, operators, `=`, and functions are ignored.
- A digit, `.`, a constant, `Ans`, or `C` clears the error and starts a new
  expression. `⌫` clears the error and restores the expression text.
  Parentheses and functions stay disabled until the error is cleared.
- No `NaN`, `Infinity`, or `-0` is ever displayed. A failed conversion is a
  notice (§7.2), never an error.

### 7.2 Notices

| Code | Trigger | Copy |
| --- | --- | --- |
| `too_large` | Programmer → Standard/Scientific carry refused | `Value is too large for {mode} mode.` |
| `not_integer` | Standard/Scientific → Programmer carry refused because the value is not a whole number, or `MR` of a non-integer | `Only whole numbers carry into Programmer mode.` |
| `out_of_range` | Standard/Scientific → Programmer carry refused because the integer does not fit the width | `Value is out of range for {width} bits.` |
| `truncated` | width change dropped a set bit | `Value truncated to {width} bits.` |

- One notice line under the display, `role="status" aria-live="polite"`.
- A notice is cleared by the next keystroke or mode switch.
- A notice never changes the value or blocks input.

---

## 8. States

| State | Trigger | Visible result |
| --- | --- | --- |
| Empty | load, `C` | `0`, empty expression line |
| Entering | digit or operator pressed | expression line grows; result shows the literal being typed, or the last operand after an operator |
| Result | `=` succeeded | expression line shows the expression, result shows the value |
| Error | any §7.1 code | error copy in the display, expression kept |
| Notice | any §7.2 code | notice line visible, value unchanged |
| Memory set | register non-empty | `M` marker in the display header |
| History empty | no entries in this mode | `No calculations yet.` |
| History full | 50 entries | oldest dropped, no notice |
| Storage blocked | read/write throws | app works, nothing persisted, no notice |

---

## 9. Accessibility

- One `main` labelled **Calculator**; one `h1` from the shell.
- The mode tabs are a real `tablist` with three `tab`s and one `tabpanel`; arrow
  keys move between tabs, `Home`/`End` jump to the ends.
- Each keypad group (scientific functions, numeric pad, programmer pad) is a
  `role="group"` with one tab stop (roving `tabindex`). Arrow keys move by
  position and `Home`/`End` to the row ends. `Tab` leaves the group. Every key
  has an accessible name; `⌫` is **Backspace**, `CE` is **Clear entry**, `C` is
  **Clear**.
- The result is an `<output id="calc-result">` with `aria-label="Result"` and
  `aria-live="off"`, because `<output>` maps to a polite status role. A separate
  visually hidden `role="status" aria-live="polite" aria-atomic="true"`
  announces the result after `=` and errors once.
- The notice line is its own `role="status"`; the two regions never announce the
  same text.
- Every interactive target is at least 44 × 44 CSS px, with one documented
  exception: a bit-ladder cell is 32 × 44 px at desktop and 32 × 36 px at
  320 px. Eight columns cannot reach 44 px each inside a 288 px content width.
  The ladder is exempt because every bit is also reachable from the keyboard,
  each cell names its bit, and the two base rows repeat the same value.
  Keys are 48 px tall on desktop and 44 px at 320 px.
- Focus is visible on keys, tabs, history rows, and the bit ladder with
  `outline: 2px solid var(--focus-ring); outline-offset: 2px`.
- Base, width, signed state, mode, disabled keys, and memory are never conveyed
  by colour alone: each carries text, a marker, or `aria-pressed` /
  `aria-disabled`.
- The bit ladder labels every cell `Bit {n}`, sets `aria-pressed` for a set bit,
  and is keyboard-operable; `ArrowUp`/`ArrowDown` move one bit, not one byte.
- Reduced motion: no animation is added, so no reduced-motion branch is needed.

---

## 10. Acceptance criteria

1. `GET /apps/calculator` redirects to `/login` signed out and to `/setup` when
   unconfigured; signed in it returns 200 with exactly one `h1` reading
   `Calculator`.
2. The page loads `/static/js/apps/calculator/index.js`, the icon returns 200,
   and the template contains no inline `<script>`, `<style>`, or `style=`.
3. The registry lists the app with name `Calculator`, its description, and a
   working icon; the app count and home-grid assertions are updated.
4. Standard evaluation with precedence: `2 + 3 × 4 =` gives `14`. Scientific:
   `-2^2` gives `-4` and `2^3^2` gives `512`.
5. Percent: `200 + 10%` gives `220`; `200 − 10%` gives `180`; `50 × 10%` gives
   `5`; a bare `10%` gives `0.1`.
6. Functions: `sin(30)` in DEG gives `0.5`; `sin(π)` gives `0`; `tan(90)` in DEG
   is a domain error; `ln(0)` is a domain error; `√(-1)` is a domain error.
7. Factorial: `5!` gives `120`; `0!` gives `1`; `171!` is an overflow error;
   `2.5!` is a domain error.
8. `0^0` gives `1`; `1/0` and `0⁻¹` give the divide-by-zero copy; `1e308 × 10`
   gives the overflow copy.
9. Display: `0.1 + 0.2` shows `0.3` and the next operation uses the full double;
   `1e16` and `1e-7` render in exponential form; 16 significant digits are
   preserved; no grouping separators appear.
10. Programmer: `255` in HEX shows `FF`; `0xFF` at BYTE signed shows `-1` in DEC
    and `FF` in HEX; unsigned shows `255`; `NOT 0` at BYTE gives `FF` (`-1`
    signed).
11. Programmer arithmetic is immediate: `2 + 3 × 4 =` gives `20`; `7 ÷ 2` gives
    `3`; `-7 ÷ 2` signed gives `-3`; `7 Mod 0` is a divide-by-zero error.
12. Shifts: `1 Lsh 8` at BYTE gives `0`; `1 Rsh 1` at BYTE gives `0`; `FF Rsh 4`
    at BYTE gives `F`; a shift count ≥ width gives `0`.
13. Width change: `0x1234` at WORD switched to BYTE shows `34` and the truncation
    notice; toggling signed changes no bits.
14. Base input gating: at OCT the `8` and `9` keys are disabled; at BIN the
    `2`–`9` and `A`–`F` keys are disabled; keyboard input of a disabled digit is
    ignored.
15. Bit ladder: 64 cells, cells at or above the width disabled, flipping a bit
    changes the value and the four base rows, and the ladder is keyboard
    operable.
16. Mode switch carries a safe integer in both directions, refuses a non-integer
    into Programmer with the `not_integer` copy, refuses an integer outside the
    width with `out_of_range`, refuses a value above 2^53 out of Programmer with
    `too_large`, and keeps the target mode's value on refusal.
17. Memory: `MS`, `MR`, `M+`, `M−`, `MC` behave per §3.6, survive a reload, show
    the `M` marker, and refuse a lossy conversion with the notice.
18. History: one list per mode, capped at 50, click-to-reuse inserts the exact
    value including exponential notation, **Clear history** empties it, and
    history is gone after reload.
19. Persistence: mode, angle, width, signed, and memory survive reload; a
    corrupt record falls back to defaults without breaking the page; a blocked
    `localStorage` leaves the page fully usable.
20. Keyboard: digits, operators, `=`, `Enter`, `Backspace`, `Delete`, `Escape`,
    `Alt+1..3`, and the Programmer operators produce the same results as the
    buttons; a key not present in the current mode does nothing; keys are
    ignored while a text input is focused.
21. Each keypad group is keyboard operable with one tab stop per group, and the
    result is announced once after `=`, not on every digit.
22. The page has no horizontal scroll at 320 px; every interactive target is at
    least 44 × 44 px except bit-ladder cells, which are at least 32 × 36 px and
    are exempt per §9; the keypad, history, and bit ladder remain usable.
23. No CSP violation appears in the console; no `innerHTML` is used for dynamic
    text.
24. At ≥1000px width the page fills the window: no content `max-width`, the
    calculator column takes the width the fluid history aside
    (`clamp(280px, 22vw, 480px)`) leaves, keypad columns share it equally, and
    the readout and key labels follow the §11.1 clamps (result 36–72px). The same
    page fits the viewport height with no scroll: the display and strips keep
    their height, the keypad rows grow to fill what is left, and only the history
    list scrolls. Keys never fall below the 48px floor (44px at ≤560px).
    Programmer mode uses a split layout from 1280px wide — six-column pad left,
    16 × 4 bit ladder right, base readouts on one line, strips on one row — so it
    fits from 675px of viewport height; below 1280px it stacks and needs about 1334px.
    Programmer below 1280px, a viewport
    shorter than the minimum stack (Standard 638px, Scientific 851px), and narrow
    one-column layouts scroll the calculator pane; that scroll is never
    horizontal.

---

## 11. Out of scope

- Unit, currency, date, and graph modes.
- Arbitrary-precision decimal arithmetic and exact rational results.
- Persistent history, history export, and history search.
- Variables, user functions, and expression storage.
- Complex, vector, matrix, and statistical operations.
- Bit rotation, byte swap, and endianness conversion.
- Custom key layouts, themes, fonts, or sounds.
- Clipboard write; selection and the browser's copy are enough.
