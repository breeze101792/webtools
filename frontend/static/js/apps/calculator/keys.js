// Key vocabulary: one source for the three keypads, the strips, and the
// document keyboard map. Imports nothing.
export const ACTIONS = Object.freeze({
  DIGIT: "digit",
  DOT: "dot",
  OPERATOR: "operator",
  EQUALS: "equals",
  CLEAR: "clear",
  CLEAR_ENTRY: "clear_entry",
  BACKSPACE: "backspace",
  NEGATE: "negate",
  PERCENT: "percent",
  FACTORIAL: "factorial",
  SQUARE: "square",
  RECIPROCAL: "reciprocal",
  POWER: "power",
  SQRT: "sqrt",
  EXP: "exp",
  PAREN_OPEN: "paren_open",
  PAREN_CLOSE: "paren_close",
  CONST_PI: "const_pi",
  CONST_E: "const_e",
  ANS: "ans",
  SIN: "sin",
  COS: "cos",
  TAN: "tan",
  INV: "inv",
  ANGLE: "angle",
  LN: "ln",
  LOG10: "log10",
  MEMORY: "memory",
  BITWISE: "bitwise",
  SHIFT: "shift",
  MOD: "mod",
  BASE: "base",
  WIDTH: "width",
  SIGNED: "signed",
  FLIP_BIT: "flip_bit",
});

const ALL_BASES = ["hex", "dec", "oct", "bin"];
const DECIMAL_BASES = ["hex", "dec", "oct"];
const INTEGER_BASES = ["hex", "dec"];
const HEX_BASE = ["hex"];

const COLUMNS = Object.freeze({ standard: 4, scientific: 4, programmer: 6 });

const ENTER_ALIASES = ["Enter"];
const LETTER_KEY = /^[A-Za-z]$/;

function digitRecord(digit, bases, extra) {
  return Object.assign(
    {
      id: `digit-${digit}`,
      label: digit,
      name: digit,
      action: ACTIONS.DIGIT,
      arg: digit,
      key: digit,
      baseGate: bases,
    },
    extra
  );
}

function hexRecord(letter) {
  return {
    id: `hex-${letter.toLowerCase()}`,
    label: letter,
    name: letter,
    action: ACTIONS.DIGIT,
    arg: letter,
    key: letter.toLowerCase(),
    baseGate: HEX_BASE,
  };
}

const add = {
  id: "add",
  label: "+",
  name: "Add",
  action: ACTIONS.OPERATOR,
  arg: "add",
  key: "+",
};
const subtract = {
  id: "subtract",
  label: "−",
  name: "Subtract",
  action: ACTIONS.OPERATOR,
  arg: "sub",
  key: "-",
};
const multiply = {
  id: "multiply",
  label: "×",
  name: "Multiply",
  action: ACTIONS.OPERATOR,
  arg: "mul",
  key: "*",
};
const divide = {
  id: "divide",
  label: "÷",
  name: "Divide",
  action: ACTIONS.OPERATOR,
  arg: "div",
  key: "/",
};
const equals = {
  id: "equals",
  label: "=",
  name: "Equals",
  action: ACTIONS.EQUALS,
  key: "=",
  rowSpan: 2,
  tone: "accent",
};
const clear = {
  id: "clear",
  label: "C",
  name: "Clear",
  action: ACTIONS.CLEAR,
  key: "Escape",
};
const clearEntry = {
  id: "clear-entry",
  label: "CE",
  name: "Clear entry",
  action: ACTIONS.CLEAR_ENTRY,
  key: "Delete",
};
const backspace = {
  id: "backspace",
  label: "⌫",
  name: "Backspace",
  action: ACTIONS.BACKSPACE,
  key: "Backspace",
};
const percent = {
  id: "percent",
  label: "%",
  name: "Percent",
  action: ACTIONS.PERCENT,
  key: "%",
};
const decimal = {
  id: "decimal",
  label: ".",
  name: "Decimal point",
  action: ACTIONS.DOT,
  key: ".",
};
const ans = {
  id: "ans",
  label: "Ans",
  name: "Ans",
  action: ACTIONS.ANS,
};
const negate = {
  id: "negate",
  label: "±",
  name: "Change sign",
  action: ACTIONS.NEGATE,
};
const negateScientific = Object.assign({}, negate, {
  id: "negate-scientific",
  key: "n",
});

const digit1 = digitRecord("1", ALL_BASES);
const digit2 = digitRecord("2", DECIMAL_BASES);
const digit3 = digitRecord("3", DECIMAL_BASES);
const digit4 = digitRecord("4", DECIMAL_BASES);
const digit5 = digitRecord("5", DECIMAL_BASES);
const digit6 = digitRecord("6", DECIMAL_BASES);
const digit7 = digitRecord("7", DECIMAL_BASES);
const digit8 = digitRecord("8", INTEGER_BASES);
const digit9 = digitRecord("9", INTEGER_BASES);
const digit0Wide = digitRecord("0", ALL_BASES, { width: 2 });
const digit0Compact = digitRecord("0", ALL_BASES, {
  id: "digit-0-compact",
});

const inv = {
  id: "inv",
  label: "2nd",
  name: "2nd",
  action: ACTIONS.INV,
  pressed: (model) => model.inv === true,
};
const sin = {
  id: "sin",
  label: "sin",
  name: "Sine",
  altLabel: "sin⁻¹",
  altName: "Inverse sine",
  action: ACTIONS.SIN,
  key: "s",
};
const cos = {
  id: "cos",
  label: "cos",
  name: "Cosine",
  altLabel: "cos⁻¹",
  altName: "Inverse cosine",
  action: ACTIONS.COS,
  key: "c",
};
const tan = {
  id: "tan",
  label: "tan",
  name: "Tangent",
  altLabel: "tan⁻¹",
  altName: "Inverse tangent",
  action: ACTIONS.TAN,
  key: "t",
};
const ln = {
  id: "ln",
  label: "ln",
  name: "Natural logarithm",
  action: ACTIONS.LN,
  key: "l",
};
const log10 = {
  id: "log10",
  label: "log₁₀",
  name: "Common logarithm",
  action: ACTIONS.LOG10,
  key: "g",
};
const square = {
  id: "square",
  label: "x²",
  name: "Square",
  action: ACTIONS.SQUARE,
};
const power = {
  id: "power",
  label: "x^y",
  name: "Power",
  action: ACTIONS.POWER,
  key: "^",
};
const sqrt = {
  id: "sqrt",
  label: "√",
  name: "Square root",
  action: ACTIONS.SQRT,
  key: "q",
};
const reciprocal = {
  id: "reciprocal",
  label: "1/x",
  name: "Reciprocal",
  action: ACTIONS.RECIPROCAL,
};
const factorial = {
  id: "factorial",
  label: "n!",
  name: "Factorial",
  action: ACTIONS.FACTORIAL,
  key: "!",
};
const pi = {
  id: "pi",
  label: "π",
  name: "Pi",
  action: ACTIONS.CONST_PI,
  key: "p",
};
const constE = {
  id: "const-e",
  label: "e",
  name: "Euler's number",
  action: ACTIONS.CONST_E,
  key: "e",
};
const exp = {
  id: "exp",
  label: "EXP",
  name: "Exponent",
  action: ACTIONS.EXP,
};
const parenOpen = {
  id: "paren-open",
  label: "(",
  name: "Open bracket",
  action: ACTIONS.PAREN_OPEN,
  key: "(",
};
const parenClose = {
  id: "paren-close",
  label: ")",
  name: "Close bracket",
  action: ACTIONS.PAREN_CLOSE,
  key: ")",
};

const mod = {
  id: "mod",
  label: "Mod",
  name: "Mod",
  action: ACTIONS.MOD,
  arg: "mod",
};
const and = {
  id: "and",
  label: "AND",
  name: "Bitwise AND",
  action: ACTIONS.BITWISE,
  arg: "and",
  key: "&",
};
const or = {
  id: "or",
  label: "OR",
  name: "Bitwise OR",
  action: ACTIONS.BITWISE,
  arg: "or",
  key: "|",
};
const xor = {
  id: "xor",
  label: "XOR",
  name: "Bitwise XOR",
  action: ACTIONS.BITWISE,
  arg: "xor",
  key: "^",
};
const not = {
  id: "not",
  label: "NOT",
  name: "NOT",
  action: ACTIONS.BITWISE,
  arg: "not",
  key: "~",
};
const lsh = {
  id: "lsh",
  label: "Lsh",
  name: "Left shift",
  action: ACTIONS.SHIFT,
  arg: "lsh",
  key: "<",
};
const rsh = {
  id: "rsh",
  label: "Rsh",
  name: "Right shift",
  action: ACTIONS.SHIFT,
  arg: "rsh",
  key: ">",
};

const hexA = hexRecord("A");
const hexB = hexRecord("B");
const hexC = hexRecord("C");
const hexD = hexRecord("D");
const hexE = hexRecord("E");
const hexF = hexRecord("F");

const STANDARD_ROWS = [
  [clear, clearEntry, backspace, divide],
  [percent, negate, ans, multiply],
  [digit7, digit8, digit9, subtract],
  [digit4, digit5, digit6, add],
  [digit1, digit2, digit3, equals],
  [digit0Wide, decimal],
];

const SCIENTIFIC_ROWS = [
  [clear, clearEntry, backspace, divide],
  [percent, negateScientific, ans, multiply],
  [digit7, digit8, digit9, subtract],
  [digit4, digit5, digit6, add],
  [digit1, digit2, digit3, equals],
  [digit0Wide, decimal],
];

const PROGRAMMER_ROWS = [
  [hexA, hexB, hexC, hexD, hexE, hexF],
  [digit7, digit8, digit9, clearEntry, clear, backspace],
  [digit4, digit5, digit6, divide, multiply, mod],
  [digit1, digit2, digit3, subtract, add, equals],
  [digit0Compact, negate, and, or, xor],
];

export const KEYS = Object.freeze({
  standard: STANDARD_ROWS,
  scientific: SCIENTIFIC_ROWS,
  programmer: PROGRAMMER_ROWS,
});

export const FUNCTION_KEYS = [
  [inv, sin, cos, tan],
  [ln, log10, square, power],
  [sqrt, reciprocal, factorial, pi],
  [constE, exp, parenOpen, parenClose],
];

export const WORD_OPS_KEYS = [not, lsh, rsh];

export const MEMORY_KEYS = [
  { id: "mc", label: "MC", name: "Memory clear", action: ACTIONS.MEMORY, arg: "mc" },
  { id: "mr", label: "MR", name: "Memory recall", action: ACTIONS.MEMORY, arg: "mr" },
  { id: "m+", label: "M+", name: "Memory add", action: ACTIONS.MEMORY, arg: "m+" },
  { id: "m-", label: "M−", name: "Memory subtract", action: ACTIONS.MEMORY, arg: "m-" },
  { id: "ms", label: "MS", name: "Memory store", action: ACTIONS.MEMORY, arg: "ms" },
];

export const BASE_ROWS = ["hex", "dec", "oct", "bin"].map((base) => ({
  base,
  rowId: `calc-base-row-${base}`,
  valueId: `calc-base-${base}`,
  pressed: (model) => model.base === base,
}));

export const WIDTH_SEGMENTS = [8, 16, 32, 64].map((width) => ({
  width,
  id: `calc-width-${{ 8: "byte", 16: "word", 32: "dword", 64: "qword" }[width]}`,
  pressed: (model) => model.width === width,
}));

function flatten(rows) {
  const flat = [];
  for (const item of rows) {
    if (Array.isArray(item)) {
      for (const key of item) {
        flat.push(key);
      }
    } else {
      flat.push(item);
    }
  }
  return flat;
}

function keysForMode(mode) {
  const pad = flatten(KEYS[mode] || []);
  const extras =
    mode === "scientific"
      ? flatten(FUNCTION_KEYS)
      : mode === "programmer"
        ? WORD_OPS_KEYS
        : [];
  return pad.concat(extras);
}

export const KEY_BY_ID = (() => {
  const map = Object.create(null);
  const tables = [
    STANDARD_ROWS,
    SCIENTIFIC_ROWS,
    PROGRAMMER_ROWS,
    FUNCTION_KEYS,
    WORD_OPS_KEYS,
    MEMORY_KEYS,
  ];
  for (const table of tables) {
    for (const key of flatten(table)) {
      const existing = map[key.id];
      if (existing === undefined) {
        map[key.id] = key;
      }
    }
  }
  return Object.freeze(map);
})();

const keyboardMaps = new Map();

function keyboardMap(mode) {
  let map = keyboardMaps.get(mode);
  if (!map) {
    map = new Map();
    for (const key of keysForMode(mode)) {
      if (typeof key.key === "string" && !map.has(key.key)) {
        map.set(key.key, key);
      }
    }
    keyboardMaps.set(mode, map);
  }
  return map;
}

export function keypadColumns(mode) {
  return COLUMNS[mode] || COLUMNS.standard;
}

export function keyForEvent(mode, event) {
  if (!event || !KEYS[mode]) {
    return null;
  }
  if (event.ctrlKey || event.metaKey || event.altKey) {
    return null;
  }
  let name = event.key;
  if (typeof name !== "string" || name === "") {
    return null;
  }
  if (LETTER_KEY.test(name)) {
    if (event.shiftKey) {
      return null;
    }
    name = name.toLowerCase();
  }
  const map = keyboardMap(mode);
  if (ENTER_ALIASES.includes(name)) {
    return map.get("=") || null;
  }
  const record = map.get(name);
  if (!record) {
    return null;
  }
  return record;
}

export function digitAvailable(key, base) {
  return !key.baseGate || key.baseGate.includes(base);
}
