// Standard and Scientific engine: tokenizer, precedence parser, evaluator, and
// the only double-to-text formatter. Pure: no DOM, no state, no side effects.
import { ACTIONS } from "./keys.js";
import { ERR } from "./codes.js";

export const MAX_ENTRY_DIGITS = 32;
export const MAX_EXPRESSION_TOKENS = 256;

const MAX_SIGNIFICANT_DIGITS = 16;
const EXPONENTIAL_ABOVE = 1e16;
const EXPONENTIAL_BELOW = 1e-6;
const FACTORIAL_MAX = 170;
const TRIG_CLEAN_LIMIT = 1;
const TRIG_PRECISION = 15;
const TRIG_EPSILON = 1e-12;
const PERCENT_DIVISOR = 100;
const MINUS = "−";

const ANGLE_FACTORS = Object.freeze({
  deg: Math.PI / 180,
  rad: 1,
  grad: Math.PI / 200,
});

const FUNCTION_NAMES = [
  "sin⁻¹",
  "cos⁻¹",
  "tan⁻¹",
  "log10",
  "sqrt",
  "sin",
  "cos",
  "tan",
  "ln",
  "√",
];

const OPERATOR_GLYPHS = Object.freeze({
  add: "+",
  sub: MINUS,
  mul: "×",
  div: "÷",
  pow: "^",
});

const POSTFIX_GLYPHS = Object.freeze(["²", "⁻¹", "!", "%"]);

const BACKSPACE_TOKENS = [
  "×10^",
  "sin⁻¹(",
  "cos⁻¹(",
  "tan⁻¹(",
  "log10(",
  "sin(",
  "cos(",
  "tan(",
  "ln(",
  "√(",
  "sqrt(",
  "⁻¹",
  "²",
];

const NUMBER_PATTERN = /^(?:\d+(?:\.\d*)?|\.\d+)(?:[eE][+-]?\d+)?/;
const LITERAL_AT_END =
  /(?:−|-)?(?:\d+(?:\.\d*)?|\.\d+)(?:[eE][+-]?\d+)?$/;
const OPERAND_ENDING = /[+\-−×÷*/^(]$/;
const EXPONENT_MARKER = /[eE]/;

class CalcError extends Error {
  constructor(code) {
    super(code);
    this.code = code;
  }
}

function fail(code) {
  throw new CalcError(code);
}

function isDigit(ch) {
  return ch >= "0" && ch <= "9";
}

function trimFixed(text) {
  if (!text.includes(".")) {
    return text;
  }
  const trimmed = text.replace(/0+$/, "").replace(/\.$/, "");
  return trimmed === "" ? "0" : trimmed;
}

function trimExponential(text) {
  const parts = text.split("e");
  const mantissa = parts[0].includes(".") ? parts[0].replace(/0+$/, "").replace(/\.$/, "") : parts[0];
  return `${mantissa}e${parts[1]}`;
}

export function formatNumber(x) {
  if (x === 0) {
    return "0";
  }
  const magnitude = Math.abs(x);
  if (magnitude >= EXPONENTIAL_ABOVE || magnitude < EXPONENTIAL_BELOW) {
    return trimExponential(x.toExponential(MAX_SIGNIFICANT_DIGITS - 1));
  }
  return trimFixed(x.toPrecision(MAX_SIGNIFICANT_DIGITS));
}

export function currentEntry(input) {
  if (!input || input.status !== "entering") {
    return null;
  }
  let literal = trailingLiteral(input.text);
  if (!literal && OPERAND_ENDING.test(input.text)) {
    literal = trailingLiteral(input.text.replace(/[+\-−×÷^]+$/, ""));
  }
  if (literal) {
    const value = Number(literal.text.replace(MINUS, "-"));
    return Number.isFinite(value) ? value : null;
  }
  if (input.text.endsWith("π")) {
    return Math.PI;
  }
  if (input.text.endsWith("e")) {
    return Math.E;
  }
  return null;
}

export function displayExpression(text) {
  return String(text || "")
    .replace(/\*/g, "×")
    .replace(/\//g, "÷")
    .replace(/sqrt/g, "√");
}

function tokenize(text) {
  const tokens = [];
  let index = 0;
  while (index < text.length) {
    const ch = text[index];
    if (ch === " ") {
      index += 1;
      continue;
    }
    if (isDigit(ch) || ch === ".") {
      const match = NUMBER_PATTERN.exec(text.slice(index));
      if (!match) {
        fail(ERR.SYNTAX);
      }
      const value = Number(match[0]);
      if (!Number.isFinite(value)) {
        fail(ERR.OVERFLOW);
      }
      tokens.push({ kind: "number", value });
      index += match[0].length;
      continue;
    }
    if (text.startsWith("⁻¹", index)) {
      tokens.push({ kind: "postfix", op: "reciprocal" });
      index += "⁻¹".length;
      continue;
    }
    const name = FUNCTION_NAMES.find((item) => text.startsWith(item, index));
    if (name) {
      tokens.push({ kind: "function", name });
      index += name.length;
      continue;
    }
    if (ch === "π" || ch === "e") {
      tokens.push({ kind: "constant", name: ch });
      index += 1;
      continue;
    }
    if (ch === "+" || ch === "-" || ch === MINUS) {
      tokens.push({ kind: "operator", op: ch === "+" ? "add" : "sub" });
      index += 1;
      continue;
    }
    if (ch === "×" || ch === "*") {
      tokens.push({ kind: "operator", op: "mul" });
      index += 1;
      continue;
    }
    if (ch === "÷" || ch === "/") {
      tokens.push({ kind: "operator", op: "div" });
      index += 1;
      continue;
    }
    if (ch === "^") {
      tokens.push({ kind: "operator", op: "pow" });
      index += 1;
      continue;
    }
    if (ch === "(") {
      tokens.push({ kind: "open" });
      index += 1;
      continue;
    }
    if (ch === ")") {
      tokens.push({ kind: "close" });
      index += 1;
      continue;
    }
    if (POSTFIX_GLYPHS.includes(ch)) {
      const op = ch === "²" ? "square" : ch === "!" ? "factorial" : "percent";
      tokens.push({ kind: "postfix", op });
      index += 1;
      continue;
    }
    fail(ERR.SYNTAX);
  }
  return tokens;
}

function tokenCount(text) {
  let count = 0;
  let index = 0;
  while (index < text.length) {
    const ch = text[index];
    if (ch === " ") {
      index += 1;
      continue;
    }
    if (isDigit(ch) || ch === ".") {
      const match = NUMBER_PATTERN.exec(text.slice(index));
      if (match) {
        count += 1;
        index += match[0].length;
        continue;
      }
    }
    if (text.startsWith("⁻¹", index)) {
      count += 1;
      index += "⁻¹".length;
      continue;
    }
    const name = FUNCTION_NAMES.find((item) => text.startsWith(item, index));
    if (name) {
      count += 1;
      index += name.length;
      continue;
    }
    count += 1;
    index += 1;
  }
  return count;
}

function parse(tokens) {
  const cursor = { tokens, index: 0 };

  function peek() {
    return cursor.tokens[cursor.index] || null;
  }

  function take(kind) {
    const token = peek();
    if (!token || token.kind !== kind) {
      fail(ERR.SYNTAX);
    }
    cursor.index += 1;
    return token;
  }

  function parseAtom() {
    const token = peek();
    if (!token) {
      fail(ERR.SYNTAX);
    }
    if (token.kind === "number") {
      cursor.index += 1;
      return { type: "number", value: token.value };
    }
    if (token.kind === "constant") {
      cursor.index += 1;
      return { type: "constant", name: token.name };
    }
    if (token.kind === "function") {
      cursor.index += 1;
      take("open");
      const argument = parseAdditive();
      take("close");
      return { type: "call", name: token.name, argument };
    }
    if (token.kind === "open") {
      cursor.index += 1;
      const inner = parseAdditive();
      take("close");
      return inner;
    }
    fail(ERR.SYNTAX);
    return null;
  }

  function parsePostfix() {
    let node = parseAtom();
    for (;;) {
      const token = peek();
      if (!token || token.kind !== "postfix") {
        return node;
      }
      cursor.index += 1;
      node = { type: "postfix", op: token.op, argument: node };
    }
  }

  function parsePower() {
    const base = parsePostfix();
    const token = peek();
    if (token && token.kind === "operator" && token.op === "pow") {
      cursor.index += 1;
      return { type: "power", base, exponent: parseUnary() };
    }
    return base;
  }

  function parseUnary() {
    const token = peek();
    if (token && token.kind === "operator" && token.op === "sub") {
      cursor.index += 1;
      return { type: "negate", argument: parseUnary() };
    }
    return parsePower();
  }

  function parseMultiplicative() {
    let left = parseUnary();
    for (;;) {
      const token = peek();
      if (!token || token.kind !== "operator") {
        return left;
      }
      if (token.op !== "mul" && token.op !== "div") {
        return left;
      }
      cursor.index += 1;
      left = { type: "binary", op: token.op, left, right: parseUnary() };
    }
  }

  function parseAdditive() {
    let left = parseMultiplicative();
    for (;;) {
      const token = peek();
      if (!token || token.kind !== "operator") {
        return left;
      }
      if (token.op !== "add" && token.op !== "sub") {
        return left;
      }
      cursor.index += 1;
      left = { type: "binary", op: token.op, left, right: parseMultiplicative() };
    }
  }

  const root = parseAdditive();
  if (cursor.index !== cursor.tokens.length) {
    fail(ERR.SYNTAX);
  }
  return root;
}

function toRadians(value, angle) {
  return value * (ANGLE_FACTORS[angle] || ANGLE_FACTORS.rad);
}

function fromRadians(value, angle) {
  return value / (ANGLE_FACTORS[angle] || ANGLE_FACTORS.rad);
}

function roundTrig(value) {
  if (value === 0 || !Number.isFinite(value)) {
    return value;
  }
  return Number(value.toPrecision(TRIG_PRECISION));
}

function inverseAngle(value, angle) {
  const result = finite(fromRadians(value, angle));
  return angle === "rad" ? result : roundTrig(result);
}

function cleanTrig(radians, result) {
  if (Math.abs(radians) >= TRIG_CLEAN_LIMIT && Math.abs(result) < TRIG_EPSILON) {
    return 0;
  }
  return roundTrig(result);
}

function factorial(value) {
  if (!Number.isInteger(value) || value < 0) {
    fail(ERR.DOMAIN);
  }
  if (value > FACTORIAL_MAX) {
    fail(ERR.OVERFLOW);
  }
  let result = 1;
  for (let index = 2; index <= value; index += 1) {
    result *= index;
  }
  return result;
}

function finite(value) {
  if (!Number.isFinite(value)) {
    fail(ERR.OVERFLOW);
  }
  return value;
}

function evaluateCall(name, argument, angle) {
  switch (name) {
    case "sin": {
      const radians = toRadians(argument, angle);
      return cleanTrig(radians, finite(Math.sin(radians)));
    }
    case "cos": {
      const radians = toRadians(argument, angle);
      return cleanTrig(radians, finite(Math.cos(radians)));
    }
    case "tan": {
      const radians = toRadians(argument, angle);
      if (Math.abs(Math.cos(radians)) < TRIG_EPSILON) {
        fail(ERR.DOMAIN);
      }
      return cleanTrig(radians, finite(Math.tan(radians)));
    }
    case "sin⁻¹": {
      if (argument < -1 || argument > 1) {
        fail(ERR.DOMAIN);
      }
      return inverseAngle(Math.asin(argument), angle);
    }
    case "cos⁻¹": {
      if (argument < -1 || argument > 1) {
        fail(ERR.DOMAIN);
      }
      return inverseAngle(Math.acos(argument), angle);
    }
    case "tan⁻¹":
      return inverseAngle(Math.atan(argument), angle);
    case "ln":
      if (!(argument > 0)) {
        fail(ERR.DOMAIN);
      }
      return finite(Math.log(argument));
    case "log10":
      if (!(argument > 0)) {
        fail(ERR.DOMAIN);
      }
      return finite(Math.log10(argument));
    case "√":
    case "sqrt":
      if (argument < 0) {
        fail(ERR.DOMAIN);
      }
      return finite(Math.sqrt(argument));
    default:
      fail(ERR.SYNTAX);
      return 0;
  }
}

function evaluateNode(node, angle) {
  switch (node.type) {
    case "number":
      return finite(node.value);
    case "constant":
      return node.name === "π" ? Math.PI : Math.E;
    case "negate":
      return finite(-evaluateNode(node.argument, angle));
    case "power": {
      const base = evaluateNode(node.base, angle);
      const exponent = evaluateNode(node.exponent, angle);
      if (base === 0 && exponent === 0) {
        return 1;
      }
      if (base < 0 && !Number.isInteger(exponent)) {
        fail(ERR.DOMAIN);
      }
      if (base === 0 && exponent < 0) {
        fail(ERR.DIV_ZERO);
      }
      return finite(Math.pow(base, exponent));
    }
    case "call":
      return evaluateCall(node.name, evaluateNode(node.argument, angle), angle);
    case "postfix": {
      const value = evaluateNode(node.argument, angle);
      if (node.op === "square") {
        return finite(value * value);
      }
      if (node.op === "reciprocal") {
        if (value === 0) {
          fail(ERR.DIV_ZERO);
        }
        return finite(1 / value);
      }
      if (node.op === "factorial") {
        return factorial(value);
      }
      return finite(value / PERCENT_DIVISOR);
    }
    case "binary": {
      const left = evaluateNode(node.left, angle);
      if ((node.op === "add" || node.op === "sub") && node.right.type === "postfix" && node.right.op === "percent") {
        const share = (left * evaluateNode(node.right.argument, angle)) / PERCENT_DIVISOR;
        return finite(node.op === "add" ? left + share : left - share);
      }
      const right = evaluateNode(node.right, angle);
      if (node.op === "add") {
        return finite(left + right);
      }
      if (node.op === "sub") {
        return finite(left - right);
      }
      if (node.op === "mul") {
        return finite(left * right);
      }
      if (right === 0) {
        fail(ERR.DIV_ZERO);
      }
      return finite(left / right);
    }
    default:
      fail(ERR.SYNTAX);
      return 0;
  }
}

export function createInput() {
  return { text: "", value: null, error: null, status: "empty" };
}

export function clear() {
  return createInput();
}

function literalFromValue(value) {
  return String(value).replace(/^-/, MINUS);
}

function expectsOperand(text) {
  return text === "" || OPERAND_ENDING.test(text);
}

function trailingLiteral(text) {
  const match = text.match(LITERAL_AT_END);
  if (!match) {
    return null;
  }
  return { start: match.index, text: match[0] };
}

function literalDigitCount(literal) {
  const mantissa = literal.split(/[eE]/)[0];
  return mantissa.replace(/[^0-9]/g, "").length;
}

function withText(input, text) {
  return {
    text,
    value: input.value,
    error: null,
    status: text ? "entering" : "empty",
  };
}

function appendText(input, suffix) {
  const base = input.status === "result" ? "" : input.text;
  const next = base + suffix;
  if (tokenCount(next) > MAX_EXPRESSION_TOKENS) {
    return Object.assign({}, input, { error: null });
  }
  return withText(input, next);
}

function appendDigit(input, digit) {
  let text = input.text;
  if (input.error) {
    text = "";
  } else if (input.status === "result") {
    text = "";
  }
  const literal = trailingLiteral(text);
  if (literal && literalDigitCount(literal.text) >= MAX_ENTRY_DIGITS) {
    return withText(input, text);
  }
  if (literal && EXPONENT_MARKER.test(literal.text)) {
    return withText(input, text);
  }
  const next = text + digit;
  if (tokenCount(next) > MAX_EXPRESSION_TOKENS) {
    return withText(input, text);
  }
  return withText(input, next);
}

function appendDot(input) {
  let text = input.text;
  if (input.error) {
    text = "";
  } else if (input.status === "result") {
    text = "";
  }
  const literal = trailingLiteral(text);
  if (literal) {
    if (literal.text.includes(".") || EXPONENT_MARKER.test(literal.text)) {
      return withText(input, text);
    }
    return withText(input, `${text}.`);
  }
  return withText(input, `${text}0.`);
}

function appendOperator(input, op) {
  if (input.error) {
    return input;
  }
  let text = input.status === "result" ? literalFromValue(input.value) : input.text;
  if (expectsOperand(text)) {
    if (op === "sub") {
      return appendText(withText(input, text), MINUS);
    }
    return withText(input, text);
  }
  return appendText(withText(input, text), OPERATOR_GLYPHS[op]);
}

function appendPostfix(input, glyph) {
  if (input.error) {
    return input;
  }
  const text = input.status === "result" ? literalFromValue(input.value) : input.text;
  if (expectsOperand(text)) {
    return withText(input, text);
  }
  return appendText(withText(input, text), glyph);
}

function appendJoined(input, suffix) {
  if (input.error) {
    return input;
  }
  const text = input.status === "result" ? "" : input.text;
  if (text !== "" && !expectsOperand(text)) {
    return appendText(withText(input, text), `×${suffix}`);
  }
  return appendText(withText(input, text), suffix);
}

function appendLiteral(input, suffix) {
  const text = input.error || input.status === "result" ? "" : input.text;
  const prefix = text !== "" && !expectsOperand(text) ? "×" : "";
  const next = `${text}${prefix}${suffix}`;
  if (tokenCount(next) > MAX_EXPRESSION_TOKENS) {
    return withText(input, text);
  }
  return withText(input, next);
}

function trailingOperandStart(text) {
  if (text.endsWith(")")) {
    let depth = 0;
    for (let index = text.length - 1; index >= 0; index -= 1) {
      if (text[index] === ")") {
        depth += 1;
      } else if (text[index] === "(") {
        depth -= 1;
        if (depth === 0) {
          let start = index;
          while (start > 0 && /[a-z⁻¹]/i.test(text[start - 1])) {
            start -= 1;
          }
          return start;
        }
      }
    }
    return -1;
  }
  const literal = trailingLiteral(text);
  return literal ? literal.start : -1;
}

function appendFunction(input, name) {
  if (input.error) {
    return input;
  }
  const text = input.status === "result" ? "" : input.text;
  if (text === "" || expectsOperand(text)) {
    return appendText(withText(input, text), `${name}(`);
  }
  const start = trailingOperandStart(text);
  if (start < 0) {
    return appendText(withText(input, text), `${name}(`);
  }
  const next = `${text.slice(0, start)}${name}(${text.slice(start)})`;
  if (tokenCount(next) > MAX_EXPRESSION_TOKENS) {
    return withText(input, text);
  }
  return withText(input, next);
}

function appendExp(input) {
  if (input.error || input.status === "result") {
    return input;
  }
  const text = input.text;
  const literal = trailingLiteral(text);
  if (!literal || EXPONENT_MARKER.test(literal.text)) {
    return withText(input, text);
  }
  return appendText(input, "×10^");
}

function appendParenClose(input) {
  if (input.error) {
    return input;
  }
  const text = input.text;
  if (expectsOperand(text)) {
    return withText(input, text);
  }
  let open = 0;
  for (const ch of text) {
    if (ch === "(") {
      open += 1;
    } else if (ch === ")") {
      open -= 1;
    }
  }
  if (open <= 0) {
    return withText(input, text);
  }
  return appendText(input, ")");
}

function clearEntry(input) {
  if (input.error) {
    return input;
  }
  const literal = trailingLiteral(input.text);
  if (!literal) {
    return input;
  }
  return withText(input, input.text.slice(0, literal.start));
}

function toggleNegate(input) {
  if (input.error) {
    return input;
  }
  const text = input.status === "result" ? "" : input.text;
  const literal = trailingLiteral(text);
  if (literal) {
    const negative = literal.text.startsWith(MINUS) || literal.text.startsWith("-");
    const body = negative ? literal.text.slice(1) : `${MINUS}${literal.text}`;
    return withText(input, text.slice(0, literal.start) + body);
  }
  if (input.value === null) {
    return input;
  }
  const negated = -input.value;
  if (input.value === 0) {
    return Object.assign({}, input, { text: "", status: "entering" });
  }
  return {
    text: literalFromValue(negated),
    value: negated,
    error: null,
    status: "entering",
  };
}

export function press(input, key, options) {
  const opts = options || {};
  const action = key.action;
  switch (action) {
    case ACTIONS.DIGIT:
      return appendDigit(input, String(key.arg));
    case ACTIONS.DOT:
      return appendDot(input);
    case ACTIONS.OPERATOR:
      return appendOperator(input, key.arg);
    case ACTIONS.POWER:
      return appendOperator(input, "pow");
    case ACTIONS.PERCENT:
      return appendPostfix(input, "%");
    case ACTIONS.SQUARE:
      return appendPostfix(input, "²");
    case ACTIONS.RECIPROCAL:
      return appendPostfix(input, "⁻¹");
    case ACTIONS.FACTORIAL:
      return appendPostfix(input, "!");
    case ACTIONS.CLEAR:
      return clear();
    case ACTIONS.CLEAR_ENTRY:
      return clearEntry(input);
    case ACTIONS.BACKSPACE:
      return backspace(input);
    case ACTIONS.NEGATE:
      return toggleNegate(input);
    case ACTIONS.EXP:
      return appendExp(input);
    case ACTIONS.PAREN_OPEN:
      return appendJoined(input, "(");
    case ACTIONS.PAREN_CLOSE:
      return appendParenClose(input);
    case ACTIONS.CONST_PI:
      return appendLiteral(input, "π");
    case ACTIONS.CONST_E:
      return appendLiteral(input, "e");
    case ACTIONS.ANS:
      return appendLiteral(
        input,
        literalFromValue(opts.ans === undefined || opts.ans === null ? 0 : opts.ans)
      );
    case ACTIONS.SIN:
      return appendFunction(input, opts.inv ? "sin⁻¹" : "sin");
    case ACTIONS.COS:
      return appendFunction(input, opts.inv ? "cos⁻¹" : "cos");
    case ACTIONS.TAN:
      return appendFunction(input, opts.inv ? "tan⁻¹" : "tan");
    case ACTIONS.LN:
      return appendFunction(input, "ln");
    case ACTIONS.LOG10:
      return appendFunction(input, "log10");
    case ACTIONS.SQRT:
      return appendFunction(input, "√");
    case ACTIONS.EQUALS:
      return evaluate(input, opts).input;
    case ACTIONS.INV:
    case ACTIONS.ANGLE:
    case ACTIONS.MEMORY:
    case ACTIONS.BITWISE:
    case ACTIONS.SHIFT:
    case ACTIONS.MOD:
    case ACTIONS.BASE:
    case ACTIONS.WIDTH:
    case ACTIONS.SIGNED:
    case ACTIONS.FLIP_BIT:
      return input;
    default:
      throw new Error(`Unknown calculator action: ${String(action)}`);
  }
}

export function backspace(input) {
  if (input.error) {
    return Object.assign({}, input, {
      error: null,
      status: input.text ? "entering" : "empty",
    });
  }
  const text = input.text;
  if (text === "") {
    return input;
  }
  const token = BACKSPACE_TOKENS.find((item) => text.endsWith(item));
  const next = token ? text.slice(0, text.length - token.length) : text.slice(0, -1);
  return withText(input, next);
}

export function evaluate(input, options) {
  const angle = (options && options.angle) || "deg";
  if (input.error) {
    return { ok: false, code: input.error, input };
  }
  if (input.status === "result") {
    return { ok: true, input, value: input.value };
  }
  if (input.text === "") {
    return {
      ok: false,
      code: ERR.SYNTAX,
      input: Object.assign({}, input, { error: ERR.SYNTAX, status: "error" }),
    };
  }
  try {
    const node = parse(tokenize(input.text));
    const value = evaluateNode(node, angle);
    return {
      ok: true,
      value,
      input: {
        text: input.text,
        value,
        error: null,
        status: "result",
      },
    };
  } catch (error) {
    const code = error instanceof CalcError ? error.code : ERR.SYNTAX;
    return {
      ok: false,
      code,
      input: Object.assign({}, input, { error: code, status: "error" }),
    };
  }
}
