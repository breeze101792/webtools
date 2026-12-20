// Wiring: element map, rendering order, delegation, keyboard, roving focus,
// tabs, announcements, and storage scheduling. The only module with listeners.
import {
  ACTIONS,
  FUNCTION_KEYS,
  KEYS,
  KEY_BY_ID,
  keyForEvent,
} from "./keys.js";
import {
  clearHistory,
  displayModel,
  persist,
  press,
  restore,
  reuseHistory,
  setMode,
} from "./state.js";
import { bitStep } from "./programmer.js";
import {
  BIT_COLUMNS,
  announce,
  renderDisplay,
  renderHistory,
  renderPressed,
  renderShell,
} from "./render.js";

const ANGLE_KEY = { action: ACTIONS.ANGLE };
const MODES = ["standard", "scientific", "programmer"];
const MODE_KEYS = { 1: "standard", 2: "scientific", 3: "programmer" };
const ANNOUNCEMENT_CLEAR_MS = 1000;
const GRID_MOVES = {
  ArrowLeft: [0, -1],
  ArrowRight: [0, 1],
  ArrowUp: [-1, 0],
  ArrowDown: [1, 0],
};
const TEXT_INPUT_TYPES = new Set([
  "text",
  "search",
  "number",
  "tel",
  "url",
  "email",
  "password",
]);

const elements = {
  tabs: document.getElementById("calc-tabs"),
  panel: document.getElementById("calc-panel"),
  main: document.querySelector(".calculator .calc-main"),
  expression: document.getElementById("calc-expression"),
  result: document.getElementById("calc-result"),
  announcer: document.getElementById("calc-announcer"),
  notice: document.getElementById("calc-notice"),
  memoryMarker: document.getElementById("calc-memory-marker"),
  angle: document.getElementById("calc-angle"),
  width: document.getElementById("calc-width"),
  memory: document.getElementById("calc-memory"),
  fnpad: document.getElementById("calc-fnpad"),
  wordops: document.getElementById("calc-wordops"),
  keypad: document.getElementById("calc-keypad"),
  bits: document.getElementById("calc-bits"),
  baseRows: document.getElementById("calc-base-rows"),
  widthRow: document.getElementById("calc-width-row"),
  widthGroup: document.getElementById("calc-width-group"),
  signed: document.getElementById("calc-signed"),
  history: document.getElementById("calc-history"),
  historyEmpty: document.getElementById("calc-history-empty"),
  clearHistory: document.getElementById("calc-clear-history"),
  baseHex: null,
  baseDec: null,
  baseOct: null,
  baseBin: null,
};

const restored = restore();
const state = restored.state;
let storageOk = restored.storageOk;
let frame = null;
let persistPending = false;
let announcementTimer = null;
let keypadLayout = null;
let fnpadLayout = null;
const roving = new Map();

function tabFor(mode) {
  return document.getElementById(`calc-tab-${mode}`);
}

function groupOf(element) {
  if (!element) {
    return null;
  }
  for (const name of ["keypad", "fnpad", "bits"]) {
    const container = elements[name];
    if (container && container.contains(element)) {
      return name;
    }
  }
  return null;
}

function elementId(element) {
  if (!element || !element.dataset) {
    return null;
  }
  return element.dataset.key || element.dataset.bit || null;
}

function selectorFor(id) {
  return `[data-key="${id}"], [data-bit="${id}"]`;
}

function refreshBaseElements() {
  elements.baseHex = document.getElementById("calc-base-hex");
  elements.baseDec = document.getElementById("calc-base-dec");
  elements.baseOct = document.getElementById("calc-base-oct");
  elements.baseBin = document.getElementById("calc-base-bin");
}

function buttonsOf(container) {
  return Array.from(container.querySelectorAll("[data-key], [data-bit]"));
}

function applyRoving() {
  for (const name of ["keypad", "fnpad", "bits"]) {
    const container = elements[name];
    if (!container || container.hidden) {
      continue;
    }
    const buttons = buttonsOf(container);
    const available = buttons.filter((button) => !button.disabled);
    if (available.length === 0) {
      continue;
    }
    const focused = document.activeElement;
    let target = null;
    if (focused && container.contains(focused) && !focused.disabled) {
      target = focused;
    } else {
      target =
        buttons.find((button) => elementId(button) === roving.get(name)) || null;
      if (!target || target.disabled) {
        target = available[0];
      }
    }
    for (const button of buttons) {
      button.tabIndex = button === target ? 0 : -1;
    }
    roving.set(name, elementId(target));
  }
}

function focusRovingKey(container) {
  const target = container.querySelector('[tabindex="0"]');
  if (target) {
    target.focus();
  }
}

function captureGroupFocus() {
  const name = groupOf(document.activeElement);
  if (!name) {
    return null;
  }
  return { name, key: elementId(document.activeElement) };
}

function restoreGroupFocus(capture) {
  if (!capture) {
    return;
  }
  const container = elements[capture.name];
  if (!container || container.hidden) {
    return;
  }
  const previous = capture.key
    ? container.querySelector(selectorFor(capture.key))
    : null;
  if (previous && !previous.disabled) {
    previous.focus();
    return;
  }
  focusRovingKey(container);
}

function renderAll(model) {
  renderShell(elements, model);
  refreshBaseElements();
  renderDisplay(elements, model);
  renderHistory(elements, model);
  renderPressed(elements, model);
  applyRoving();
}

function renderBody(model) {
  renderDisplay(elements, model);
  renderHistory(elements, model);
  renderPressed(elements, model);
  applyRoving();
}

function schedulePersist() {
  if (!storageOk) {
    return;
  }
  persistPending = true;
  if (frame !== null) {
    return;
  }
  frame = window.requestAnimationFrame(() => {
    frame = null;
    flushPersist();
  });
}

function flushPersist() {
  if (frame !== null) {
    window.cancelAnimationFrame(frame);
    frame = null;
  }
  if (!persistPending) {
    return;
  }
  persistPending = false;
  if (!persist(state)) {
    storageOk = false;
  }
}

function clearAnnouncement() {
  window.clearTimeout(announcementTimer);
  announcementTimer = null;
  announce(elements, "");
}

function say(text) {
  window.clearTimeout(announcementTimer);
  announce(elements, text);
  announcementTimer = window.setTimeout(() => {
    announcementTimer = null;
    announce(elements, "");
  }, ANNOUNCEMENT_CLEAR_MS);
}

function announceOutcome(key, before, model) {
  if (model.error && model.error !== before.error) {
    say(model.result);
    return;
  }
  if (key.action !== ACTIONS.EQUALS || model.error) {
    return;
  }
  if (before.expression === model.expression && before.result === model.result) {
    return;
  }
  say(model.expression ? `${model.expression} ${model.result}` : model.result);
}

function run(key) {
  const before = displayModel(state);
  const capture = captureGroupFocus();
  press(state, key);
  const model = displayModel(state);
  renderBody(model);
  schedulePersist();
  announceOutcome(key, before, model);
  restoreGroupFocus(capture);
}

function control(key) {
  press(state, key);
  renderBody(displayModel(state));
  schedulePersist();
}

function updateTabs() {
  for (const mode of MODES) {
    const tab = tabFor(mode);
    if (!tab) {
      continue;
    }
    const selected = state.mode === mode;
    tab.setAttribute("aria-selected", selected ? "true" : "false");
    tab.tabIndex = selected ? 0 : -1;
  }
}

function switchToMode(mode, focusTab) {
  if (!MODES.includes(mode)) {
    return;
  }
  if (state.mode === mode) {
    if (focusTab) {
      const tab = tabFor(mode);
      if (tab) {
        tab.focus();
      }
    }
    return;
  }
  const capture = captureGroupFocus();
  setMode(state, mode);
  updateTabs();
  keypadLayout = layoutFor(KEYS[mode]);
  renderAll(displayModel(state));
  schedulePersist();
  if (focusTab) {
    const tab = tabFor(mode);
    if (tab) {
      tab.focus();
    }
    return;
  }
  restoreGroupFocus(capture);
}

function layoutFor(rows) {
  const cells = new Map();
  const byCell = new Map();
  let columns = 0;
  let row = 0;
  for (const rowRecords of rows) {
    let column = 0;
    for (const record of rowRecords) {
      const rowSpan = record.rowSpan || 1;
      const colSpan = record.width || 1;
      const taken = () => {
        for (let r = row; r < row + rowSpan; r += 1) {
          for (let c = column; c < column + colSpan; c += 1) {
            if (byCell.has(`${r}:${c}`)) {
              return true;
            }
          }
        }
        return false;
      };
      while (taken()) {
        column += 1;
      }
      cells.set(record.id, { row, column, rowSpan, colSpan });
      for (let r = row; r < row + rowSpan; r += 1) {
        for (let c = column; c < column + colSpan; c += 1) {
          byCell.set(`${r}:${c}`, record.id);
        }
      }
      column += colSpan;
      columns = Math.max(columns, column);
    }
    row += 1;
  }
  return { cells, byCell, rows: row, columns };
}

function nextInGrid(layout, id, rowStep, columnStep, enabled) {
  const current = layout.cells.get(id);
  if (!current) {
    return null;
  }
  let row = current.row;
  let column = current.column;
  const steps = layout.rows * layout.columns;
  for (let step = 0; step < steps; step += 1) {
    row += rowStep;
    column += columnStep;
    if (row < 0 || row >= layout.rows || column < 0 || column >= layout.columns) {
      return null;
    }
    const candidate = layout.byCell.get(`${row}:${column}`);
    if (!candidate || candidate === id) {
      continue;
    }
    if (enabled(candidate)) {
      return candidate;
    }
    const cell = layout.cells.get(candidate);
    if (columnStep !== 0) {
      column = columnStep > 0 ? cell.column + cell.colSpan - 1 : cell.column;
    } else {
      row = rowStep > 0 ? cell.row + cell.rowSpan - 1 : cell.row;
    }
  }
  return null;
}

function rowEdge(layout, id, direction) {
  const current = layout.cells.get(id);
  if (!current) {
    return null;
  }
  let found = null;
  for (const [candidate, cell] of layout.cells) {
    if (cell.row + cell.rowSpan <= current.row) {
      continue;
    }
    if (cell.row >= current.row + current.rowSpan) {
      continue;
    }
    if (!found) {
      found = candidate;
      continue;
    }
    const best = layout.cells.get(found);
    if (direction > 0 ? cell.column > best.column : cell.column < best.column) {
      found = candidate;
    }
  }
  return found;
}

function moveGridFocus(event, container, layout) {
  const button = event.target.closest("[data-key]");
  if (!button || !container.contains(button) || !layout) {
    return;
  }
  if (event.key === "Home" || event.key === "End") {
    event.preventDefault();
    const target = rowEdge(layout, button.dataset.key, event.key === "Home" ? -1 : 1);
    const next = target ? container.querySelector(`[data-key="${target}"]`) : null;
    if (next && !next.disabled) {
      next.focus();
      applyRoving();
    }
    return;
  }
  const move = GRID_MOVES[event.key];
  if (!move) {
    return;
  }
  event.preventDefault();
  const enabled = (id) => {
    const next = container.querySelector(`[data-key="${id}"]`);
    return Boolean(next) && !next.disabled;
  };
  const target = nextInGrid(layout, button.dataset.key, move[0], move[1], enabled);
  const next = target ? container.querySelector(`[data-key="${target}"]`) : null;
  if (next) {
    next.focus();
    applyRoving();
  }
}

function focusBit(bit) {
  const cell = elements.bits.querySelector(`[data-bit="${bit}"]`);
  if (cell && !cell.disabled) {
    cell.focus();
    applyRoving();
  }
}

// The ladder is 8 columns stacked and 16 in the split layout, so the column count
// is read from the rendered grid rather than assumed.
function bitColumns() {
  const template = getComputedStyle(elements.bits).gridTemplateColumns;
  const count = template && template !== "none" ? template.split(" ").length : BIT_COLUMNS;
  return count > 0 ? count : BIT_COLUMNS;
}

function onBitsKeydown(event) {
  const cell = event.target.closest("[data-bit]");
  if (!cell) {
    return;
  }
  const bit = Number(cell.dataset.bit);
  const target = bitStep(bit, event.key, bitColumns());
  if (target === null || target === bit || target >= state.prog.width) {
    event.preventDefault();
    return;
  }
  event.preventDefault();
  focusBit(target);
}

function isEditable(target) {
  if (!target || !target.tagName) {
    return false;
  }
  const tag = target.tagName.toLowerCase();
  if (tag === "textarea" || tag === "select") {
    return true;
  }
  if (tag === "input") {
    return TEXT_INPUT_TYPES.has((target.type || "text").toLowerCase());
  }
  return target.isContentEditable === true;
}

function isButtonTarget(target) {
  return Boolean(target && target.closest && target.closest("button"));
}

function onDocumentKeydown(event) {
  if (event.altKey && !event.ctrlKey && !event.metaKey && MODE_KEYS[event.key]) {
    event.preventDefault();
    switchToMode(MODE_KEYS[event.key], true);
    return;
  }
  if (event.key === "Alt" || event.key === "Tab") {
    return;
  }
  if (isEditable(event.target)) {
    return;
  }
  if ((event.key === "Enter" || event.key === " ") && isButtonTarget(event.target)) {
    return;
  }
  const key = keyForEvent(state.mode, event);
  if (!key) {
    return;
  }
  if (
    key.baseGate &&
    state.mode === "programmer" &&
    !key.baseGate.includes(state.prog.base)
  ) {
    return;
  }
  event.preventDefault();
  clearAnnouncement();
  run(key);
}

function onTabsKeydown(event) {
  const tabs = MODES.map(tabFor).filter(Boolean);
  const index = tabs.indexOf(document.activeElement);
  if (index < 0) {
    return;
  }
  let next = index;
  if (event.key === "ArrowRight") {
    next = (index + 1) % tabs.length;
  } else if (event.key === "ArrowLeft") {
    next = (index - 1 + tabs.length) % tabs.length;
  } else if (event.key === "Home") {
    next = 0;
  } else if (event.key === "End") {
    next = tabs.length - 1;
  } else {
    return;
  }
  event.preventDefault();
  switchToMode(MODES[next], true);
}

function onPanelClick(event) {
  const target = event.target;
  if (!target || !target.closest) {
    return;
  }
  const keyButton = target.closest("[data-key]");
  if (keyButton && elements.panel.contains(keyButton) && !keyButton.disabled) {
    const record = KEY_BY_ID[keyButton.dataset.key];
    if (record) {
      run(record);
    }
    return;
  }
  const baseButton = target.closest("[data-base]");
  if (baseButton && elements.baseRows.contains(baseButton)) {
    control({ action: ACTIONS.BASE, arg: baseButton.dataset.base });
    return;
  }
  const widthButton = target.closest("[data-width]");
  if (widthButton && elements.widthGroup.contains(widthButton)) {
    control({
      action: ACTIONS.WIDTH,
      arg: Number(widthButton.dataset.width),
    });
    return;
  }
  const bitButton = target.closest("[data-bit]");
  if (bitButton && elements.bits.contains(bitButton) && !bitButton.disabled) {
    run({ action: ACTIONS.FLIP_BIT, arg: Number(bitButton.dataset.bit) });
  }
}

function onHistoryClick(event) {
  const row = event.target.closest("[data-index]");
  if (!row) {
    return;
  }
  reuseHistory(state, row.dataset.mode, Number(row.dataset.index));
  renderBody(displayModel(state));
  schedulePersist();
  focusRovingKey(elements.keypad);
}

function onRadioKeydown(event, container, attribute) {
  const items = Array.from(container.querySelectorAll(`[${attribute}]`));
  const current = items.indexOf(document.activeElement);
  if (current < 0) {
    return;
  }
  let next = current;
  if (event.key === "ArrowRight" || event.key === "ArrowDown") {
    next = (current + 1) % items.length;
  } else if (event.key === "ArrowLeft" || event.key === "ArrowUp") {
    next = (current - 1 + items.length) % items.length;
  } else if (event.key === "Home") {
    next = 0;
  } else if (event.key === "End") {
    next = items.length - 1;
  } else {
    return;
  }
  event.preventDefault();
  items[next].focus();
  items[next].click();
}

function onSignedChange() {
  control({ action: ACTIONS.SIGNED, arg: elements.signed.checked });
}

function onClearHistoryClick() {
  if (state.history[state.mode].length === 0) {
    return;
  }
  clearHistory(state);
  renderHistory(elements, displayModel(state));
}

function onVisibilityChange() {
  if (document.visibilityState === "hidden") {
    flushPersist();
  }
}

function init() {
  updateTabs();
  keypadLayout = layoutFor(KEYS[state.mode] || KEYS.standard);
  fnpadLayout = layoutFor(FUNCTION_KEYS);
  renderAll(displayModel(state));

  elements.tabs.addEventListener("keydown", onTabsKeydown);
  elements.tabs.addEventListener("click", (event) => {
    const tab = event.target.closest("[data-mode]");
    if (tab) {
      switchToMode(tab.dataset.mode, false);
    }
  });
  elements.panel.addEventListener("click", onPanelClick);
  elements.history.addEventListener("click", onHistoryClick);
  elements.clearHistory.addEventListener("click", onClearHistoryClick);
  elements.angle.addEventListener("click", () => {
    clearAnnouncement();
    run(ANGLE_KEY);
  });
  elements.signed.addEventListener("change", onSignedChange);
  elements.keypad.addEventListener("keydown", (event) => {
    moveGridFocus(event, elements.keypad, keypadLayout);
  });
  elements.fnpad.addEventListener("keydown", (event) => {
    moveGridFocus(event, elements.fnpad, fnpadLayout);
  });
  elements.baseRows.addEventListener("keydown", (event) =>
    onRadioKeydown(event, elements.baseRows, "data-base")
  );
  elements.widthGroup.addEventListener("keydown", (event) =>
    onRadioKeydown(event, elements.widthGroup, "data-width")
  );
  elements.bits.addEventListener("keydown", onBitsKeydown);
  document.addEventListener("keydown", onDocumentKeydown);
  document.addEventListener("visibilitychange", onVisibilityChange);
  window.addEventListener("pagehide", flushPersist);
}

init();
