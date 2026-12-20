// App state, mode/memory/history transitions, and persistence. The only module
// that converts between the double tower and the BigInt tower.
import * as expr from "./expr.js";
import * as programmer from "./programmer.js";
import { ACTIONS } from "./keys.js";
import { NOTICE, errorMessage, noticeMessage } from "./codes.js";
import { get, set } from "../../storage.js";

export const STORAGE_KEY = "webtools:calculator:state";
export const HISTORY_LIMIT = 50;

const MODES = ["standard", "scientific", "programmer"];
const ANGLES = ["deg", "rad", "grad"];
const DEFAULT_MODE = "standard";
const DEFAULT_ANGLE = "deg";
const DEFAULT_WIDTH = 64;
const DEFAULT_SIGNED = true;
const SHIFT_ACTIONS = ["lsh", "rsh"];
const INTEGER_TEXT = /^-?\d+$/;
const RECORD_VERSION = 1;

let lastWritten = null;

function isMode(mode) {
  return MODES.includes(mode);
}

function isAngle(angle) {
  return ANGLES.includes(angle);
}

function isWidth(width) {
  return programmer.WIDTHS.includes(width);
}

function maskOf(width) {
  return (1n << BigInt(width)) - 1n;
}

function validMemory(value) {
  if (!value || typeof value !== "object" || Array.isArray(value)) {
    return null;
  }
  if (!isMode(value.mode) || typeof value.value !== "string") {
    return null;
  }
  const numeric = Number(value.value);
  if (!Number.isFinite(numeric)) {
    return null;
  }
  const record = { mode: value.mode, value: value.value };
  if (value.mode === "programmer" && !INTEGER_TEXT.test(value.value)) {
    return null;
  }
  if (isWidth(value.width)) {
    record.width = value.width;
  }
  return record;
}

export function createState(record) {
  const source = record && typeof record === "object" && !Array.isArray(record) ? record : {};
  const prog = programmer.createState();
  prog.width = isWidth(source.width) ? source.width : DEFAULT_WIDTH;
  prog.signed = typeof source.signed === "boolean" ? source.signed : DEFAULT_SIGNED;
  return {
    mode: isMode(source.mode) ? source.mode : DEFAULT_MODE,
    angle: isAngle(source.angle) ? source.angle : DEFAULT_ANGLE,
    expr: expr.createInput(),
    prog,
    ans: { expr: null, prog: null },
    memory: validMemory(source.memory),
    history: { standard: [], scientific: [], programmer: [] },
    notice: null,
    inv: false,
  };
}

export function restore(raw) {
  const text = raw === undefined ? get(STORAGE_KEY) : raw;
  if (text === null || text === undefined) {
    return { state: createState(null), storageOk: true };
  }
  try {
    const record = JSON.parse(text);
    if (!record || typeof record !== "object" || Array.isArray(record)) {
      return { state: createState(null), storageOk: true };
    }
    return { state: createState(record), storageOk: true };
  } catch (error) {
    return { state: createState(null), storageOk: true };
  }
}

export function persistRecord(state) {
  return {
    v: RECORD_VERSION,
    mode: state.mode,
    angle: state.angle,
    width: state.prog.width,
    signed: state.prog.signed,
    memory: state.memory
      ? { mode: state.memory.mode, value: state.memory.value, ...(state.memory.width ? { width: state.memory.width } : {}) }
      : null,
  };
}

export function persist(state) {
  const text = JSON.stringify(persistRecord(state));
  if (text === lastWritten) {
    return true;
  }
  if (!set(STORAGE_KEY, text)) {
    return false;
  }
  lastWritten = text;
  return true;
}

function notice(code, params) {
  return { code, params: params || {} };
}

function syncProgrammerNotice(state) {
  if (!state.prog.notice) {
    return;
  }
  state.notice = notice(state.prog.notice, { width: state.prog.width });
  state.prog = Object.assign({}, state.prog, { notice: null });
}

function hasError(state) {
  return state.mode === "programmer"
    ? state.prog.error !== null
    : state.expr.error !== null;
}

function addHistory(state, mode, entry) {
  const list = state.history[mode];
  list.unshift(entry);
  if (list.length > HISTORY_LIMIT) {
    list.length = HISTORY_LIMIT;
  }
}

function evaluateExpression(state) {
  const input = state.expr;
  if (input.status === "result") {
    return;
  }
  const result = expr.evaluate(input, { angle: state.angle });
  state.expr = result.input;
  if (!result.ok) {
    return;
  }
  state.ans.expr = result.value;
  addHistory(state, state.mode, {
    expression: expr.displayExpression(input.text),
    result: expr.formatNumber(result.value),
    value: String(result.value),
  });
}

function applyProgrammer(state, key) {
  switch (key.action) {
    case ACTIONS.DIGIT:
      state.prog = programmer.digit(state.prog, key.arg);
      return;
    case ACTIONS.OPERATOR:
      state.prog = programmer.operator(state.prog, key.arg);
      return;
    case ACTIONS.MOD:
      state.prog = programmer.operator(state.prog, "mod");
      return;
    case ACTIONS.BITWISE:
      state.prog =
        key.arg === "not"
          ? programmer.unary(state.prog, "not")
          : programmer.operator(state.prog, key.arg);
      return;
    case ACTIONS.SHIFT:
      state.prog = programmer.operator(state.prog, key.arg);
      return;
    case ACTIONS.NEGATE:
      state.prog = programmer.unary(state.prog, "neg");
      return;
    case ACTIONS.CLEAR:
      state.prog = programmer.clearAll(state.prog);
      return;
    case ACTIONS.CLEAR_ENTRY:
      state.prog = programmer.clearEntry(state.prog);
      return;
    case ACTIONS.BACKSPACE:
      state.prog = programmer.backspace(state.prog);
      return;
    case ACTIONS.EQUALS:
      evaluateProgrammer(state);
      return;
    default:
      return;
  }
}

function evaluateProgrammer(state) {
  const before = state.prog;
  const applied = before.pending !== null;
  const accumulator = before.acc === null ? 0n : before.acc;
  const shift = SHIFT_ACTIONS.includes(before.pending);
  const operand =
    before.entry === null ? (shift ? 0n : accumulator) : before.entry;
  state.prog = programmer.equals(before);
  syncProgrammerNotice(state);
  if (state.prog.error || !applied) {
    return;
  }
  state.ans.prog = programmer.interpret(state.prog, state.prog.acc);
  addHistory(state, "programmer", {
    expression: `${programmer.formatBase(
      accumulator,
      before.base,
      before.width,
      before.signed
    )} ${programmer.operatorLabel(before.pending)} ${programmer.formatBase(
      operand,
      before.base,
      before.width,
      before.signed
    )}`,
    result: programmer.formatBase(
      state.prog.acc,
      before.base,
      before.width,
      before.signed
    ),
    value: state.ans.prog.toString(),
    width: before.width,
  });
}

function pressExpression(state, key) {
  if (key.action === ACTIONS.EQUALS) {
    evaluateExpression(state);
    return;
  }
  state.expr = expr.press(state.expr, key, {
    angle: state.angle,
    ans: state.ans.expr,
    inv: state.inv,
  });
}

export function press(state, key) {
  if (!key || typeof key.action !== "string") {
    return;
  }
  state.notice = null;
  switch (key.action) {
    case ACTIONS.INV:
      state.inv = !state.inv;
      return;
    case ACTIONS.ANGLE:
      cycleAngle(state);
      return;
    case ACTIONS.MEMORY:
      memoryAction(state, key.arg);
      return;
    case ACTIONS.BASE:
      setBase(state, key.arg);
      return;
    case ACTIONS.WIDTH:
      setWidth(state, Number(key.arg));
      return;
    case ACTIONS.SIGNED:
      setSigned(state, key.arg === undefined ? true : Boolean(key.arg));
      return;
    case ACTIONS.FLIP_BIT:
      flipBit(state, Number(key.arg));
      return;
    default:
      break;
  }
  if (state.mode === "programmer") {
    applyProgrammer(state, key);
    syncProgrammerNotice(state);
    return;
  }
  pressExpression(state, key);
}

export function setMode(state, mode) {
  if (!isMode(mode) || state.mode === mode) {
    return;
  }
  const from = state.mode;
  state.mode = mode;
  state.notice = null;
  state.inv = false;
  if (from === "programmer" && mode !== "programmer") {
    carryOutOfProgrammer(state, mode);
    return;
  }
  if (from !== "programmer" && mode === "programmer") {
    carryIntoProgrammer(state);
  }
}

function carryOutOfProgrammer(state, target) {
  const converted = programmer.toNumber(
    programmer.activeValue(state.prog),
    state.prog.width,
    state.prog.signed
  );
  if (!converted.ok) {
    state.notice = notice(converted.code, { mode: target });
    return;
  }
  state.expr = {
    text: "",
    value: converted.value,
    error: null,
    status: "result",
  };
  state.ans.expr = converted.value;
}

function carryIntoProgrammer(state) {
  if (state.expr.value === null || state.expr.error) {
    return;
  }
  const converted = programmer.fromNumber(state.expr.value, state.prog.width);
  if (!converted.ok) {
    state.notice = notice(converted.code, { width: state.prog.width });
    return;
  }
  state.prog = Object.assign({}, state.prog, {
    acc: converted.value,
    entry: null,
    pending: null,
    error: null,
    notice: null,
  });
}

function cycleAngle(state) {
  const index = ANGLES.indexOf(state.angle);
  state.angle = ANGLES[(index + 1) % ANGLES.length];
}

export function setAngle(state, angle) {
  if (!isAngle(angle)) {
    return;
  }
  state.notice = null;
  state.angle = angle;
}

export function setWidth(state, width) {
  if (!isWidth(width)) {
    return;
  }
  state.notice = null;
  state.prog = programmer.setWidth(state.prog, width);
  syncProgrammerNotice(state);
}

export function setSigned(state, signed) {
  state.notice = null;
  state.prog = programmer.setSigned(state.prog, Boolean(signed));
}

export function setBase(state, base) {
  if (!programmer.BASES.includes(base)) {
    return;
  }
  state.notice = null;
  state.prog = programmer.setBase(state.prog, base);
}

export function flipBit(state, index) {
  state.notice = null;
  state.prog = programmer.flipBit(state.prog, index);
}

function expressionDisplayValue(state) {
  const entry = expr.currentEntry(state.expr);
  if (entry !== null) {
    return entry;
  }
  return state.expr.value === null ? 0 : state.expr.value;
}

function currentMemory(state) {
  if (state.mode === "programmer") {
    return {
      mode: "programmer",
      value: programmer
        .interpret(state.prog, programmer.activeValue(state.prog))
        .toString(),
      width: state.prog.width,
    };
  }
  return { mode: state.mode, value: String(expressionDisplayValue(state)) };
}

function recallProgrammer(state, record) {
  const current = state.prog.width;
  const mask = maskOf(current);
  if (record.mode === "programmer") {
    const stored = programmer.patternFrom(
      BigInt(record.value),
      record.width || current
    );
    state.prog = Object.assign({}, state.prog, {
      acc: stored & mask,
      entry: null,
      pending: null,
      error: null,
      notice: null,
    });
    if ((stored & ~mask) !== 0n) {
      state.notice = notice(NOTICE.TRUNCATED, { width: current });
    }
    return;
  }
  const converted = programmer.fromNumber(Number(record.value), current);
  if (!converted.ok) {
    state.notice = notice(converted.code, { width: current });
    return;
  }
  state.prog = Object.assign({}, state.prog, {
    acc: converted.value,
    entry: null,
    pending: null,
    error: null,
    notice: null,
  });
}

function recallExpression(state, record) {
  const numeric = Number(record.value);
  if (!Number.isFinite(numeric)) {
    return;
  }
  if (record.mode === "programmer" && !Number.isSafeInteger(numeric)) {
    state.notice = notice(NOTICE.TOO_LARGE, { mode: state.mode });
    return;
  }
  state.expr = {
    text: record.value,
    value: numeric,
    error: null,
    status: "entering",
  };
}

function addProgrammerMemory(state, sign) {
  const current = programmer.activeValue(state.prog);
  const record = state.memory;
  if (!record) {
    const stored = sign === 1 ? current : programmer.patternFrom(-current, state.prog.width);
    state.memory = {
      mode: "programmer",
      value: programmer.interpret(state.prog, stored).toString(),
      width: state.prog.width,
    };
    return;
  }
  let base;
  if (record.mode === "programmer") {
    base = programmer.patternFrom(BigInt(record.value), record.width || state.prog.width);
  } else {
    const converted = programmer.fromNumber(Number(record.value), state.prog.width);
    if (!converted.ok) {
      state.notice = notice(converted.code, { width: state.prog.width });
      return;
    }
    base = converted.value;
  }
  const combined = sign === 1 ? base + current : base - current;
  const masked = programmer.patternFrom(combined, state.prog.width);
  state.memory = {
    mode: "programmer",
    value: programmer.interpret(state.prog, masked).toString(),
    width: state.prog.width,
  };
}

function addExpressionMemory(state, sign) {
  const current = expressionDisplayValue(state);
  const record = state.memory;
  if (!record) {
    const value = sign === 1 ? current : -current;
    state.memory = { mode: state.mode, value: String(value) };
    return;
  }
  const numeric = Number(record.value);
  if (!Number.isFinite(numeric)) {
    return;
  }
  if (record.mode === "programmer" && !Number.isSafeInteger(numeric)) {
    state.notice = notice(NOTICE.TOO_LARGE, { mode: state.mode });
    return;
  }
  const next = sign === 1 ? numeric + current : numeric - current;
  if (!Number.isFinite(next)) {
    return;
  }
  state.memory = { mode: state.mode, value: String(next) };
}

export function memoryAction(state, which) {
  state.notice = null;
  if (which === "mc") {
    state.memory = null;
    return;
  }
  if (which === "ms") {
    if (hasError(state)) {
      return;
    }
    state.memory = currentMemory(state);
    return;
  }
  if (which === "mr") {
    if (!state.memory) {
      return;
    }
    if (state.mode === "programmer") {
      recallProgrammer(state, state.memory);
      return;
    }
    recallExpression(state, state.memory);
    return;
  }
  if (which === "m+" || which === "m-") {
    if (hasError(state)) {
      return;
    }
    const sign = which === "m+" ? 1 : -1;
    if (state.mode === "programmer") {
      addProgrammerMemory(state, sign);
      return;
    }
    addExpressionMemory(state, sign);
  }
}

export function reuseHistory(state, mode, index) {
  const list = state.history[mode];
  const entry = list ? list[index] : null;
  if (!entry) {
    return;
  }
  state.notice = null;
  if (state.mode === "programmer") {
    const current = state.prog.width;
    if (entry.width) {
      const stored = programmer.patternFrom(BigInt(entry.value), entry.width);
      const mask = maskOf(current);
      state.prog = Object.assign({}, state.prog, {
        acc: stored & mask,
        entry: null,
        pending: null,
        error: null,
        notice: null,
      });
      if ((stored & ~mask) !== 0n) {
        state.notice = notice(NOTICE.TRUNCATED, { width: current });
      }
      return;
    }
    const converted = programmer.fromNumber(Number(entry.value), current);
    if (!converted.ok) {
      state.notice = notice(converted.code, { width: current });
      return;
    }
    state.prog = Object.assign({}, state.prog, {
      acc: converted.value,
      entry: null,
      pending: null,
      error: null,
      notice: null,
    });
    return;
  }
  if (entry.width) {
    const numeric = Number(BigInt(entry.value));
    if (!Number.isSafeInteger(numeric)) {
      state.notice = notice(NOTICE.TOO_LARGE, { mode: state.mode });
      return;
    }
    state.expr = { text: entry.value, value: numeric, error: null, status: "entering" };
    return;
  }
  const numeric = Number(entry.value);
  if (!Number.isFinite(numeric)) {
    return;
  }
  state.expr = { text: entry.value, value: numeric, error: null, status: "entering" };
}

export function clearHistory(state) {
  state.history[state.mode] = [];
}

function bitsModel(state) {
  const value = programmer.activeValue(state.prog);
  const width = state.prog.width;
  const bits = [];
  for (let index = 63; index >= 0; index -= 1) {
    const set = ((value >> BigInt(index)) & 1n) === 1n;
    bits.push({ index, set, enabled: index < width });
  }
  return bits;
}

export function displayModel(state) {
  const model = {
    mode: state.mode,
    angle: state.angle,
    inv: state.inv,
    base: state.prog.base,
    width: state.prog.width,
    signed: state.prog.signed,
    expression: "",
    result: "0",
    error: null,
    baseRows: null,
    bits: null,
    statusText: "",
    noticeText: state.notice
      ? noticeMessage(state.notice.code, state.notice.params)
      : "",
    memorySet: state.memory !== null,
    historyRows: state.history[state.mode].map((entry, index) => ({
      index,
      expression: entry.expression,
      result: entry.result,
    })),
  };
  if (state.mode === "programmer") {
    const prog = state.prog;
    const width = prog.width;
    const signed = prog.signed;
    const base = prog.base;
    model.error = prog.error;
    model.expression = prog.pending
      ? `${programmer.formatBase(prog.acc === null ? 0n : prog.acc, base, width, signed)} ${programmer.operatorLabel(prog.pending)}`
      : "";
    model.result = prog.error
      ? errorMessage(prog.error)
      : programmer.formatBase(programmer.activeValue(prog), base, width, signed);
    model.baseRows = {};
    for (const name of programmer.BASES) {
      model.baseRows[name] = programmer.formatBase(
        programmer.activeValue(prog),
        name,
        width,
        signed
      );
    }
    model.statusText = `${programmer.widthLabel(width)} · ${
      signed ? "signed" : "unsigned"
    }`;
    model.bits = bitsModel(state);
    return model;
  }
  const input = state.expr;
  const text = expr.displayExpression(input.text);
  model.error = input.error;
  model.expression =
    input.error || input.status !== "result" || text === ""
      ? text
      : `${text} =`;
  const entry = expr.currentEntry(input);
  model.result = input.error
    ? errorMessage(input.error)
    : entry !== null
      ? expr.formatNumber(entry)
      : input.value === null
        ? "0"
        : expr.formatNumber(input.value);
  return model;
}
