// Programmer engine: BigInt patterns bound to a word width. Pure: no DOM.
import { ERR, NOTICE } from "./codes.js";

export const MAX_WIDTH = 64;
export const WIDTHS = [8, 16, 32, MAX_WIDTH];
export const BASES = ["hex", "dec", "oct", "bin"];
export const OPERATORS = ["add", "sub", "mul", "div", "mod", "and", "or", "xor", "lsh", "rsh"];

const SHIFT_OPERATORS = ["lsh", "rsh"];

// Bit-ladder navigation. The ladder is laid out 63..0 left to right, so a cell
// index is MAX_WIDTH - 1 - bit. The column count comes from the rendered grid:
// the ladder is 8 columns stacked and 16 in the split layout.
export function bitStep(bit, key, columns) {
  const index = MAX_WIDTH - 1 - bit;
  const rowStart = index - (index % columns);
  let target = index;
  if (key === "Home") {
    target = rowStart;
  } else if (key === "End") {
    target = Math.min(rowStart + columns - 1, MAX_WIDTH - 1);
  } else if (key === "ArrowLeft") {
    target = index - 1;
  } else if (key === "ArrowRight") {
    target = index + 1;
  } else if (key === "ArrowUp") {
    target = index - columns;
  } else if (key === "ArrowDown") {
    target = index + columns;
  } else {
    return null;
  }
  if (target < 0 || target >= MAX_WIDTH) {
    return null;
  }
  return MAX_WIDTH - 1 - target;
}

const WIDTH_LABELS = Object.freeze({
  8: "BYTE",
  16: "WORD",
  32: "DWORD",
  64: "QWORD",
});

const BASE_RADIX = Object.freeze({ hex: 16, dec: 10, oct: 8, bin: 2 });

const OPERATOR_LABELS = Object.freeze({
  add: "+",
  sub: "−",
  mul: "×",
  div: "÷",
  mod: "Mod",
  and: "AND",
  or: "OR",
  xor: "XOR",
  lsh: "Lsh",
  rsh: "Rsh",
});

const HEX_LETTER_BASE = 10;
const HEX_LETTER_OFFSET = 65;

function maskFor(width) {
  return (1n << BigInt(width)) - 1n;
}

function normalise(value, width) {
  return value & maskFor(width);
}

export function widthLabel(width) {
  return WIDTH_LABELS[width] || "";
}

export function baseLabel(base) {
  return String(base).toUpperCase();
}

export function operatorLabel(op) {
  return OPERATOR_LABELS[op] || "";
}

function interpretWith(value, width, signed) {
  const pattern = normalise(value, width);
  if (!signed) {
    return pattern;
  }
  const signBit = 1n << BigInt(width - 1);
  return pattern >= signBit ? pattern - (1n << BigInt(width)) : pattern;
}

export function createState() {
  return {
    acc: null,
    entry: null,
    pending: null,
    base: "dec",
    width: 64,
    signed: true,
    error: null,
    notice: null,
  };
}

export function activeValue(state) {
  if (state.entry !== null) {
    return state.entry;
  }
  if (state.acc !== null) {
    return state.acc;
  }
  return 0n;
}

export function interpret(state, value) {
  return interpretWith(value, state.width, state.signed);
}

export function patternFrom(value, width) {
  return normalise(BigInt(value), width);
}

export function formatBase(value, base, width, signed) {
  const pattern = normalise(value, width);
  if (base === "dec") {
    const shown = signed ? interpretWith(pattern, width, true) : pattern;
    return shown.toString();
  }
  if (base === "hex") {
    return pattern.toString(16).toUpperCase();
  }
  if (base === "oct") {
    return pattern.toString(8);
  }
  const digits = pattern.toString(2);
  const groups = [];
  for (let end = digits.length; end > 0; end -= 4) {
    groups.unshift(digits.slice(Math.max(0, end - 4), end));
  }
  return groups.join(" ");
}

export function toNumber(value, width, signed) {
  const number = Number(interpretWith(value, width, signed));
  if (!Number.isSafeInteger(number)) {
    return { ok: false, code: NOTICE.TOO_LARGE };
  }
  return { ok: true, value: number };
}

export function fromNumber(x, width) {
  if (typeof x !== "number" || !Number.isFinite(x) || !Number.isInteger(x)) {
    return { ok: false, code: NOTICE.NOT_INTEGER };
  }
  const lowest = -(1n << BigInt(width - 1));
  const highest = (1n << BigInt(width)) - 1n;
  const big = BigInt(x);
  if (big < lowest || big > highest) {
    return { ok: false, code: NOTICE.OUT_OF_RANGE };
  }
  return { ok: true, value: normalise(big, width) };
}

function digitValue(ch) {
  const code = String(ch).toUpperCase();
  if (code >= "0" && code <= "9") {
    return Number(code);
  }
  if (code >= "A" && code <= "F") {
    return HEX_LETTER_BASE + code.charCodeAt(0) - HEX_LETTER_OFFSET;
  }
  return -1;
}

export function digit(state, ch) {
  const value = digitValue(ch);
  if (value < 0 || value >= BASE_RADIX[state.base]) {
    return state;
  }
  const radix = BigInt(BASE_RADIX[state.base]);
  const previous = state.entry === null ? 0n : state.entry;
  const entry = normalise(previous * radix + BigInt(value), state.width);
  const acc =
    state.entry === null && state.pending === null ? null : state.acc;
  return Object.assign({}, state, { acc, entry, error: null, notice: null });
}

function applyBinary(left, op, right, width, signed) {
  const mask = maskFor(width);
  if (op === "add") {
    return { ok: true, value: normalise(left + right, width) };
  }
  if (op === "sub") {
    return { ok: true, value: normalise(left - right, width) };
  }
  if (op === "mul") {
    return { ok: true, value: normalise(left * right, width) };
  }
  if (op === "and" || op === "or" || op === "xor") {
    const combined =
      op === "and" ? left & right : op === "or" ? left | right : left ^ right;
    return { ok: true, value: combined & mask };
  }
  if (op === "div" || op === "mod") {
    const dividend = interpretWith(left, width, signed);
    const divisor = interpretWith(right, width, signed);
    if (divisor === 0n) {
      return { ok: false, code: ERR.DIV_ZERO };
    }
    const result = op === "div" ? dividend / divisor : dividend % divisor;
    return { ok: true, value: normalise(result, width) };
  }
  if (SHIFT_OPERATORS.includes(op)) {
    if (right >= BigInt(width)) {
      return { ok: true, value: 0n };
    }
    return {
      ok: true,
      value: op === "lsh" ? normalise(left << right, width) : left >> right,
    };
  }
  return { ok: true, value: normalise(left, width) };
}

function operandFor(state) {
  if (state.entry !== null) {
    return state.entry;
  }
  if (SHIFT_OPERATORS.includes(state.pending)) {
    return 0n;
  }
  return state.acc === null ? 0n : state.acc;
}

export function operator(state, op) {
  if (state.error || !OPERATORS.includes(op)) {
    return state;
  }
  if (state.pending !== null && state.entry === null) {
    return Object.assign({}, state, {
      pending: op,
      error: null,
      notice: null,
    });
  }
  let acc = state.acc === null ? activeValue(state) : state.acc;
  if (state.pending !== null) {
    const applied = applyBinary(
      state.acc === null ? 0n : state.acc,
      state.pending,
      operandFor(state),
      state.width,
      state.signed
    );
    if (!applied.ok) {
      return Object.assign({}, state, { error: applied.code, notice: null });
    }
    acc = applied.value;
  }
  return Object.assign({}, state, {
    acc,
    entry: null,
    pending: op,
    error: null,
    notice: null,
  });
}

export function equals(state) {
  if (state.error) {
    return state;
  }
  if (state.pending === null) {
    return Object.assign({}, state, {
      acc: normalise(activeValue(state), state.width),
      entry: null,
      error: null,
      notice: null,
    });
  }
  const applied = applyBinary(
    state.acc === null ? 0n : state.acc,
    state.pending,
    operandFor(state),
    state.width,
    state.signed
  );
  if (!applied.ok) {
    return Object.assign({}, state, { error: applied.code, notice: null });
  }
  return Object.assign({}, state, {
    acc: applied.value,
    entry: null,
    pending: null,
    error: null,
    notice: null,
  });
}

export function unary(state, op) {
  if (state.error || (op !== "not" && op !== "neg")) {
    return state;
  }
  let base = state;
  if (state.pending !== null && SHIFT_OPERATORS.includes(state.pending) && state.entry === null) {
    const applied = applyBinary(
      state.acc === null ? 0n : state.acc,
      state.pending,
      0n,
      state.width,
      state.signed
    );
    if (!applied.ok) {
      return Object.assign({}, state, { error: applied.code, notice: null });
    }
    base = Object.assign({}, state, {
      acc: applied.value,
      entry: null,
      pending: null,
    });
  }
  const value = activeValue(base);
  const result =
    op === "not" ? normalise(~value, base.width) : normalise(-value, base.width);
  if (base.pending === null) {
    return Object.assign({}, base, {
      acc: result,
      entry: null,
      error: null,
      notice: null,
    });
  }
  return Object.assign({}, base, { entry: result, error: null, notice: null });
}

export function flipBit(state, index) {
  if (!Number.isInteger(index) || index < 0 || index >= state.width) {
    return state;
  }
  const toggled = normalise(
    activeValue(state) ^ (1n << BigInt(index)),
    state.width
  );
  if (state.pending === null) {
    return Object.assign({}, state, {
      acc: toggled,
      entry: null,
      error: null,
      notice: null,
    });
  }
  return Object.assign({}, state, { entry: toggled, error: null, notice: null });
}

export function setBase(state, base) {
  if (!BASES.includes(base) || state.base === base) {
    return state;
  }
  return Object.assign({}, state, { base });
}

function losesBits(value, width) {
  return value !== null && (value & ~maskFor(width)) !== 0n;
}

export function setWidth(state, width) {
  if (!WIDTHS.includes(width) || state.width === width) {
    return state;
  }
  const truncated = losesBits(state.acc, width) || losesBits(state.entry, width);
  return Object.assign({}, state, {
    width,
    acc: state.acc === null ? null : normalise(state.acc, width),
    entry: state.entry === null ? null : normalise(state.entry, width),
    error: null,
    notice: truncated ? NOTICE.TRUNCATED : null,
  });
}

export function setSigned(state, signed) {
  if (typeof signed !== "boolean" || state.signed === signed) {
    return state;
  }
  return Object.assign({}, state, { signed });
}

export function clearEntry(state) {
  return Object.assign({}, state, {
    entry: null,
    acc: state.pending === null ? null : state.acc,
    error: null,
    notice: null,
  });
}

export function backspace(state) {
  if (state.error) {
    return Object.assign({}, state, { error: null, notice: null });
  }
  if (state.entry === null) {
    return state;
  }
  const radix = BigInt(BASE_RADIX[state.base]);
  return Object.assign({}, state, {
    entry: state.entry / radix,
    notice: null,
  });
}

export function clearAll(state) {
  return Object.assign(createState(), {
    base: state.base,
    width: state.width,
    signed: state.signed,
  });
}
