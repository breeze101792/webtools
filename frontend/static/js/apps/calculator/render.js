// DOM writes only. Never mutates app state, never evaluates, never reads state.
import {
  ACTIONS,
  BASE_ROWS,
  FUNCTION_KEYS,
  KEYS,
  KEY_BY_ID,
  WIDTH_SEGMENTS,
  WORD_OPS_KEYS,
  digitAvailable,
  keypadColumns,
} from "./keys.js";
import { MAX_WIDTH, baseLabel, widthLabel } from "./programmer.js";

const MODE_LABELS = Object.freeze({
  standard: "Standard",
  scientific: "Scientific",
  programmer: "Programmer",
});

const ANGLE_LABELS = Object.freeze({ deg: "DEG", rad: "RAD", grad: "GRAD" });
const ANGLE_NAMES = Object.freeze({
  deg: "degrees",
  rad: "radians",
  grad: "gradians",
});

const FUNCTION_COLUMNS = 4;
export const BIT_COLUMNS = 8;
const BIT_COUNT = MAX_WIDTH;
const LONG_RESULT_LENGTH = 16;
const HISTORY_ROW_NAME = "Use the result {result} from {expression}";

const ERROR_DISABLED_ACTIONS = new Set([
  ACTIONS.SIN,
  ACTIONS.COS,
  ACTIONS.TAN,
  ACTIONS.LN,
  ACTIONS.LOG10,
  ACTIONS.SQUARE,
  ACTIONS.POWER,
  ACTIONS.SQRT,
  ACTIONS.RECIPROCAL,
  ACTIONS.FACTORIAL,
  ACTIONS.EXP,
  ACTIONS.PAREN_OPEN,
  ACTIONS.PAREN_CLOSE,
]);

const ERROR_DISABLED_MEMORY = new Set(["ms", "m+", "m-"]);

let historySignature = null;

function setText(element, text) {
  if (element && element.textContent !== text) {
    element.textContent = text;
  }
}

function show(element, visible) {
  if (element) {
    element.hidden = !visible;
  }
}

function span(className, text) {
  const element = document.createElement("span");
  element.className = className;
  element.textContent = text;
  return element;
}

function keyClass(record) {
  if (record.tone === "accent") {
    return "calc-key calc-key--equals";
  }
  if (
    record.action === ACTIONS.CLEAR ||
    record.action === ACTIONS.CLEAR_ENTRY ||
    record.action === ACTIONS.BACKSPACE
  ) {
    return "calc-key calc-key--muted";
  }
  if (record.action === ACTIONS.DIGIT) {
    return "calc-key calc-key--digit";
  }
  return "calc-key calc-key--op";
}

function accessibleName(record) {
  return record.name && record.name !== record.label ? record.name : "";
}

function keyButton(record) {
  const button = document.createElement("button");
  button.type = "button";
  button.className = keyClass(record);
  button.dataset.key = record.id;
  button.textContent = record.label;
  const name = accessibleName(record);
  if (name) {
    button.setAttribute("aria-label", name);
  }
  const columnSpan = record.width || 1;
  const rowSpan = record.rowSpan || 1;
  if (columnSpan > 1 || rowSpan > 1) {
    button.dataset.span = String(Math.max(columnSpan, rowSpan));
  }
  if (typeof record.pressed === "function") {
    button.setAttribute("aria-pressed", "false");
  }
  return button;
}

function buildGrid(container, rows, columns) {
  container.replaceChildren();
  container.dataset.cols = String(columns);
  for (const row of rows) {
    for (const record of row) {
      container.append(keyButton(record));
    }
  }
}

function buildStrip(container, records) {
  container.replaceChildren();
  for (const record of records) {
    container.append(keyButton(record));
  }
}

function buildBaseRows(container) {
  container.replaceChildren();
  for (const row of BASE_ROWS) {
    const button = document.createElement("button");
    button.type = "button";
    button.className = "calc-base-row";
    button.id = row.rowId;
    button.dataset.base = row.base;
    button.setAttribute("role", "radio");
    button.setAttribute("aria-checked", "false");
    const value = span("calc-base-value", "");
    value.id = row.valueId;
    button.append(span("calc-base-label", baseLabel(row.base)), value);
    container.append(button);
  }
}

function buildWidthSegments(container) {
  container.replaceChildren();
  for (const segment of WIDTH_SEGMENTS) {
    const button = document.createElement("button");
    button.type = "button";
    button.id = segment.id;
    button.dataset.width = String(segment.width);
    button.setAttribute("role", "radio");
    button.setAttribute("aria-checked", "false");
    button.setAttribute(
      "aria-label",
      `${segment.width}-bit width (${widthLabel(segment.width)})`
    );
    button.textContent = widthLabel(segment.width);
    container.append(button);
  }
}

function buildBits(container) {
  container.replaceChildren();
  container.dataset.cols = String(BIT_COLUMNS);
  for (let index = BIT_COUNT - 1; index >= 0; index -= 1) {
    const cell = document.createElement("button");
    cell.type = "button";
    cell.className = "calc-bit";
    cell.dataset.bit = String(index);
    cell.setAttribute("aria-label", `Bit ${index}`);
    cell.setAttribute("aria-pressed", "false");
    cell.append(span("calc-bit-index", String(index)), span("calc-bit-value", "0"));
    container.append(cell);
  }
}

export function renderShell(elements, model) {
  const mode = model.mode;
  historySignature = null;
  elements.panel.setAttribute("aria-labelledby", `calc-tab-${mode}`);
  elements.panel.dataset.mode = mode;
  elements.main.setAttribute(
    "aria-label",
    `${MODE_LABELS[mode] || MODE_LABELS.standard} calculator`
  );

  show(elements.fnpad, mode === "scientific");
  show(elements.widthRow, mode === "programmer");
  show(elements.wordops, mode === "programmer");
  show(elements.baseRows, mode === "programmer");
  show(elements.bits, mode === "programmer");
  show(elements.angle, mode === "scientific");
  show(elements.width, mode === "programmer");

  if (mode === "scientific") {
    buildGrid(elements.fnpad, FUNCTION_KEYS, FUNCTION_COLUMNS);
  } else {
    elements.fnpad.replaceChildren();
  }

  if (mode === "programmer") {
    buildStrip(elements.wordops, WORD_OPS_KEYS);
    buildBaseRows(elements.baseRows);
    buildWidthSegments(elements.widthGroup);
    buildBits(elements.bits);
  } else {
    elements.wordops.replaceChildren();
    elements.baseRows.replaceChildren();
    elements.widthGroup.replaceChildren();
    elements.bits.replaceChildren();
  }

  buildGrid(elements.keypad, KEYS[mode] || KEYS.standard, keypadColumns(mode));
}

function scrollExpressionToEnd(element) {
  if (element.scrollWidth > element.clientWidth) {
    element.scrollLeft = element.scrollWidth;
  }
}

function renderBaseValues(elements, baseRows) {
  setText(elements.baseHex, baseRows.hex);
  setText(elements.baseDec, baseRows.dec);
  setText(elements.baseOct, baseRows.oct);
  setText(elements.baseBin, baseRows.bin);
}

function renderBits(elements, bits) {
  const cells = elements.bits.children;
  for (let position = 0; position < cells.length; position += 1) {
    const cell = cells[position];
    const bit = bits[position];
    if (!bit) {
      continue;
    }
    cell.setAttribute("aria-pressed", bit.set ? "true" : "false");
    cell.setAttribute("aria-disabled", bit.enabled ? "false" : "true");
    cell.disabled = !bit.enabled;
    cell.classList.toggle("calc-bit--set", bit.set);
    cell.classList.toggle("calc-bit--disabled", !bit.enabled);
    const value = cell.querySelector(".calc-bit-value");
    if (value) {
      setText(value, bit.set ? "1" : "0");
    }
  }
}

export function renderDisplay(elements, model) {
  setText(elements.expression, model.expression);
  scrollExpressionToEnd(elements.expression);

  setText(elements.result, model.result);
  if (model.error) {
    elements.result.dataset.tone = "error";
  } else {
    delete elements.result.dataset.tone;
  }
  elements.result.classList.toggle(
    "calc-result--long",
    model.result.length > LONG_RESULT_LENGTH
  );

  setText(elements.notice, model.noticeText);
  show(elements.notice, model.noticeText !== "");

  show(elements.memoryMarker, model.memorySet);

  const angleLabel = ANGLE_LABELS[model.angle] || ANGLE_LABELS.deg;
  setText(elements.angle, angleLabel);
  elements.angle.setAttribute(
    "aria-label",
    `Angle unit: ${ANGLE_NAMES[model.angle] || ANGLE_NAMES.deg}`
  );
  show(elements.angle, model.mode === "scientific");
  show(elements.width, model.mode === "programmer");
  setText(elements.width, model.statusText);

  if (model.baseRows) {
    renderBaseValues(elements, model.baseRows);
  }
  if (model.bits) {
    renderBits(elements, model.bits);
  }
}

function disabledFor(record, model) {
  if (
    model.mode === "programmer" &&
    record.baseGate &&
    !digitAvailable(record, model.base)
  ) {
    return true;
  }
  if (!model.error) {
    return false;
  }
  if (record.action === ACTIONS.MEMORY) {
    return ERROR_DISABLED_MEMORY.has(record.arg);
  }
  return ERROR_DISABLED_ACTIONS.has(record.action);
}

function renderKey(button, record, model) {
  const label = model.inv && record.altLabel ? record.altLabel : record.label;
  const name = model.inv && record.altName ? record.altName : accessibleName(record);
  setText(button, label);
  if (name) {
    button.setAttribute("aria-label", name);
  } else {
    button.removeAttribute("aria-label");
  }
  if (typeof record.pressed === "function") {
    button.setAttribute("aria-pressed", record.pressed(model) ? "true" : "false");
  }
  button.disabled = disabledFor(record, model);
  button.classList.toggle("calc-key--disabled", button.disabled);
}

export function renderPressed(elements, model) {
  const containers = [
    elements.keypad,
    elements.fnpad,
    elements.wordops,
    elements.memory,
  ];
  for (const container of containers) {
    if (!container) {
      continue;
    }
    for (const button of container.querySelectorAll("[data-key]")) {
      const record = KEY_BY_ID[button.dataset.key];
      if (record) {
        renderKey(button, record, model);
      }
    }
  }

  for (const row of BASE_ROWS) {
    const button = document.getElementById(row.rowId);
    if (button) {
      const checked = row.pressed(model);
      button.setAttribute("aria-checked", checked ? "true" : "false");
      button.tabIndex = checked ? 0 : -1;
    }
  }
  for (const segment of WIDTH_SEGMENTS) {
    const button = document.getElementById(segment.id);
    if (button) {
      const checked = segment.pressed(model);
      button.setAttribute("aria-checked", checked ? "true" : "false");
      button.tabIndex = checked ? 0 : -1;
    }
  }
  if (elements.signed) {
    elements.signed.checked = model.signed;
  }
}

function historyRowName(row) {
  return HISTORY_ROW_NAME.replace("{result}", row.result).replace(
    "{expression}",
    row.expression
  );
}

export function renderHistory(elements, model) {
  const rows = model.historyRows;
  const signature = `${model.mode}|${rows
    .map((row) => `${row.index}:${row.result}:${row.expression}`)
    .join(",")}`;
  elements.historyEmpty.hidden = rows.length > 0;
  elements.history.hidden = rows.length === 0;
  elements.clearHistory.disabled = rows.length === 0;
  if (signature === historySignature) {
    return;
  }
  historySignature = signature;
  const list = [];
  for (const row of rows) {
    const item = document.createElement("li");
    const button = document.createElement("button");
    button.type = "button";
    button.className = "calc-history-row";
    button.dataset.index = String(row.index);
    button.dataset.mode = model.mode;
    button.setAttribute("aria-label", historyRowName(row));
    button.append(
      span("calc-history-expr", row.expression),
      span("calc-history-value", row.result)
    );
    item.append(button);
    list.push(item);
  }
  elements.history.replaceChildren(...list);
}

export function announce(elements, text) {
  setText(elements.announcer, text);
}
