// keys.js: the single source for the three keypads and the keyboard map.
// Behaviour: docs/requirements/calculator-app.md §3.8, §5.5;
// shape: docs/architecture/calculator-frontend.md §5.
import { describe, it } from "node:test";
import assert from "node:assert/strict";

import {
  ACTIONS,
  BASE_ROWS,
  FUNCTION_KEYS,
  KEYS,
  KEY_BY_ID,
  MEMORY_KEYS,
  WIDTH_SEGMENTS,
  WORD_OPS_KEYS,
  digitAvailable,
  keyForEvent,
  keypadColumns,
} from "../../../frontend/static/js/apps/calculator/keys.js";

const MODES = ["standard", "scientific", "programmer"];

function flatten(rows) {
  const flat = [];
  for (const item of rows) {
    if (Array.isArray(item)) {
      flat.push(...flatten(item));
    } else {
      flat.push(item);
    }
  }
  return flat;
}

/** Every key record the module exposes, including strips and shared tables. */
function everyKey() {
  return [
    ...flatten(KEYS.standard),
    ...flatten(KEYS.scientific),
    ...flatten(KEYS.programmer),
    ...flatten(FUNCTION_KEYS),
    ...WORD_OPS_KEYS,
    ...MEMORY_KEYS,
  ];
}

/** The keys that belong to one mode, as index.js and render.js see them. */
function keysForMode(mode) {
  const pad = flatten(KEYS[mode]);
  if (mode === "scientific") {
    return pad.concat(flatten(FUNCTION_KEYS));
  }
  if (mode === "programmer") {
    return pad.concat(WORD_OPS_KEYS);
  }
  return pad;
}

const ACTIONS_SET = new Set(Object.values(ACTIONS));

describe("key records", () => {
  it("declares a unique action for every action name", () => {
    const values = Object.values(ACTIONS);

    assert.equal(new Set(values).size, values.length);
  });

  it("gives every key an action that exists in ACTIONS", () => {
    for (const key of everyKey()) {
      assert.equal(ACTIONS_SET.has(key.action), true, `key ${key.id}: ${key.action}`);
    }
  });

  it("gives every key an id, a label, and an accessible name", () => {
    for (const key of everyKey()) {
      assert.equal(typeof key.id, "string");
      assert.ok(key.id.length > 0);
      assert.equal(typeof key.label, "string");
      assert.ok(key.label.length > 0, `key ${key.id} has no label`);
      assert.equal(typeof key.name, "string", `key ${key.id} has no accessible name`);
      assert.ok(key.name.length > 0, `key ${key.id} has no accessible name`);
    }
  });

  it("uses an id for exactly one key", () => {
    const byId = new Map();
    for (const key of everyKey()) {
      const identity = JSON.stringify([key.label, key.name, key.action, key.arg]);
      if (!byId.has(key.id)) {
        byId.set(key.id, identity);
        continue;
      }
      assert.equal(
        byId.get(key.id),
        identity,
        `id ${key.id} names two different keys`
      );
    }
  });

  it("uses ids unique within one mode", () => {
    for (const mode of MODES) {
      const ids = keysForMode(mode).map((key) => key.id);
      assert.equal(new Set(ids).size, ids.length, mode);
    }
  });

  it("names the digits and the glyph keys for assistive tech", () => {
    const byId = KEY_BY_ID;

    assert.equal(byId.backspace.name, "Backspace");
    assert.equal(byId["clear-entry"].name, "Clear entry");
    assert.equal(byId.clear.name, "Clear");
    assert.equal(byId.negate.name, "Change sign");
    assert.equal(byId.sqrt.name, "Square root");
    assert.equal(byId.square.name, "Square");
    assert.equal(byId.power.name, "Power");
    assert.equal(byId.reciprocal.name, "Reciprocal");
    assert.equal(byId.factorial.name, "Factorial");
    assert.equal(byId.exp.name, "Exponent");
    assert.equal(byId.sin.altName, "Inverse sine");
    assert.equal(byId.log10.name, "Common logarithm");
    assert.equal(byId.ln.name, "Natural logarithm");
    assert.equal(byId.lsh.name, "Left shift");
    assert.equal(byId.rsh.name, "Right shift");
  });

  it("indexes every key by id", () => {
    for (const key of everyKey()) {
      assert.ok(KEY_BY_ID[key.id], `missing KEY_BY_ID entry for ${key.id}`);
      assert.equal(KEY_BY_ID[key.id].action, key.action);
      assert.equal(KEY_BY_ID[key.id].label, key.label);
    }
    for (const id of ["mc", "mr", "m+", "m-", "ms"]) {
      assert.equal(KEY_BY_ID[id].action, ACTIONS.MEMORY);
    }
  });
});

describe("grid layout", () => {
  it("uses four columns for Standard and Scientific and six for Programmer", () => {
    assert.equal(keypadColumns("standard"), 4);
    assert.equal(keypadColumns("scientific"), 4);
    assert.equal(keypadColumns("programmer"), 6);
  });

  it("fills every Standard and Scientific row to four columns", () => {
    for (const mode of ["standard", "scientific"]) {
      const rows = KEYS[mode];
      for (const [index, row] of rows.entries()) {
        const occupied = row.reduce((total, key) => total + (key.width || 1), 0);
        // The last row carries three keys because equals spans into column 4.
        assert.equal(occupied, index === rows.length - 1 ? 3 : 4, `${mode} row ${index}`);
      }
    }
  });

  it("fills the Programmer rows to six columns around the spanning equals", () => {
    const rows = KEYS.programmer;

    assert.equal(rows.length, 5);
    for (const [index, row] of rows.entries()) {
      const occupied = row.reduce((total, key) => total + (key.width || 1), 0);
      // The last row stops at five because equals spans down into column six.
      assert.equal(occupied, index === 4 ? 5 : 6, `row ${index}`);
    }
  });

  it("spans equals across two rows in every mode", () => {
    for (const mode of MODES) {
      const equals = flatten(KEYS[mode]).find((key) => key.id === "equals");
      assert.ok(equals, mode);
      assert.equal(equals.rowSpan, 2, mode);
      assert.equal(equals.tone, "accent", mode);
    }
  });

  it("widens zero to two columns outside Programmer", () => {
    assert.equal(flatten(KEYS.standard).find((key) => key.id === "digit-0").width, 2);
    assert.equal(flatten(KEYS.scientific).find((key) => key.id === "digit-0").width, 2);
  });

  it("keeps zero one column wide in Programmer", () => {
    const zero = flatten(KEYS.programmer).find((key) => key.arg === "0");

    assert.equal(zero.id, "digit-0-compact");
    assert.equal(zero.width, undefined);
  });

  it("keeps the remaining keys one column wide", () => {
    for (const key of everyKey()) {
      if (["equals", "digit-0"].includes(key.id)) {
        continue;
      }
      assert.equal(key.width === undefined || key.width === 1, true, key.id);
    }
  });
});

describe("keyboard bindings", () => {
  it("gives no two keys in one mode the same keyboard binding", () => {
    for (const mode of MODES) {
      const bound = keysForMode(mode).filter((key) => typeof key.key === "string");
      const seen = new Map();
      for (const key of bound) {
        assert.equal(typeof key.key, "string");
        assert.equal(
          seen.has(key.key),
          false,
          `${mode}: "${key.key}" is bound by ${seen.get(key.key)} and ${key.id}`
        );
        seen.set(key.key, key.id);
      }
    }
  });

  it("binds every printable digit and operator in Standard", () => {
    const mode = "standard";
    for (const name of [
      "0", "1", "2", "3", "4", "5", "6", "7", "8", "9",
      "+", "-", "*", "/", ".", "=", "%", "Escape", "Delete", "Backspace",
    ]) {
      assert.ok(keyForEvent(mode, { key: name }), `${mode} has no binding for ${name}`);
    }
  });

  it("binds the Scientific-only keys", () => {
    const mode = "scientific";
    for (const name of ["s", "c", "t", "l", "g", "q", "p", "e", "n", "^", "!", "(", ")"]) {
      assert.ok(keyForEvent(mode, { key: name }), `${mode} has no binding for ${name}`);
    }
  });

  it("binds hex letters and the bitwise keys in Programmer", () => {
    const mode = "programmer";
    for (const name of ["a", "b", "c", "d", "e", "f", "&", "|", "~", "^", "<", ">"]) {
      assert.ok(keyForEvent(mode, { key: name }), `${mode} has no binding for ${name}`);
    }
    assert.equal(keyForEvent(mode, { key: "a" }).arg, "A");
  });

  it("scopes the letter shortcuts to their own mode", () => {
    assert.equal(keyForEvent("standard", { key: "s" }), null);
    assert.equal(keyForEvent("standard", { key: "q" }), null);
    assert.equal(keyForEvent("scientific", { key: "a" }), null);
    assert.equal(keyForEvent("programmer", { key: "q" }), null);
    assert.equal(keyForEvent("standard", { key: "^" }), null);
  });

  it("maps both equals and Enter to the equals key", () => {
    for (const mode of MODES) {
      assert.equal(keyForEvent(mode, { key: "=" }).id, "equals", mode);
      assert.equal(keyForEvent(mode, { key: "Enter" }).id, "equals", mode);
    }
  });

  it("ignores a key held with a modifier", () => {
    for (const modifier of ["ctrlKey", "metaKey", "altKey"]) {
      assert.equal(keyForEvent("standard", { key: "1", [modifier]: true }), null);
    }
  });

  it("ignores an uppercase letter typed with shift", () => {
    assert.equal(keyForEvent("scientific", { key: "S", shiftKey: true }), null);
    assert.equal(keyForEvent("scientific", { key: "S" }).id, "sin");
  });

  it("ignores an unbound key, an empty key, and an unknown mode", () => {
    assert.equal(keyForEvent("standard", { key: "F5" }), null);
    assert.equal(keyForEvent("standard", { key: "" }), null);
    assert.equal(keyForEvent("standard", {}), null);
    assert.equal(keyForEvent("standard", null), null);
    assert.equal(keyForEvent("nope", { key: "1" }), null);
  });
});

describe("base gating", () => {
  const expected = {
    0: ["hex", "dec", "oct", "bin"],
    1: ["hex", "dec", "oct", "bin"],
    2: ["hex", "dec", "oct"],
    3: ["hex", "dec", "oct"],
    4: ["hex", "dec", "oct"],
    5: ["hex", "dec", "oct"],
    6: ["hex", "dec", "oct"],
    7: ["hex", "dec", "oct"],
    8: ["hex", "dec"],
    9: ["hex", "dec"],
    A: ["hex"],
    B: ["hex"],
    C: ["hex"],
    D: ["hex"],
    E: ["hex"],
    F: ["hex"],
  };

  it("gates every Programmer digit exactly as the requirements table says", () => {
    const digits = flatten(KEYS.programmer).filter((key) => key.action === ACTIONS.DIGIT);

    assert.equal(digits.length, 16);
    for (const key of digits) {
      assert.deepEqual(key.baseGate, expected[key.arg], `digit ${key.arg}`);
    }
  });

  it("lets only 0 and 1 into binary", () => {
    for (const [digit, bases] of Object.entries(expected)) {
      assert.equal(digitAvailable({ baseGate: bases }, "bin"), bases.includes("bin"), digit);
    }
  });

  it("disables 8 and 9 at OCT", () => {
    const byId = KEY_BY_ID;

    assert.equal(digitAvailable(byId["digit-8"], "oct"), false);
    assert.equal(digitAvailable(byId["digit-9"], "oct"), false);
    assert.equal(digitAvailable(byId["digit-7"], "oct"), true);
  });

  it("disables 2 to 9 and A to F at BIN", () => {
    for (const digit of "23456789ABCDEF") {
      const key = flatten(KEYS.programmer).find((item) => item.arg === digit);
      assert.equal(digitAvailable(key, "bin"), false, digit);
    }
  });

  it("disables the hex letters outside HEX", () => {
    for (const digit of "ABCDEF") {
      const key = flatten(KEYS.programmer).find((item) => item.arg === digit);
      assert.equal(digitAvailable(key, "hex"), true, digit);
      for (const base of ["dec", "oct", "bin"]) {
        assert.equal(digitAvailable(key, base), false, `${digit} in ${base}`);
      }
    }
  });

  it("leaves keys without a gate always available", () => {
    for (const key of everyKey()) {
      if (key.action === ACTIONS.DIGIT) {
        assert.ok(Array.isArray(key.baseGate), `${key.id} needs a baseGate`);
        continue;
      }
      assert.equal(key.baseGate, undefined, `${key.id} must not carry a baseGate`);
    }
  });

  it("reports a digit key's availability through digitAvailable only", () => {
    assert.equal(digitAvailable({}, "bin"), true);
  });
});

describe("stateful controls", () => {
  it("reports the pressed 2nd key from the model", () => {
    const inv = flatten(FUNCTION_KEYS).find((key) => key.id === "inv");

    assert.equal(inv.action, ACTIONS.INV);
    assert.equal(inv.pressed({ inv: true }), true);
    assert.equal(inv.pressed({ inv: false }), false);
  });

  it("labels the base rows with their ids and model state", () => {
    assert.deepEqual(
      BASE_ROWS.map((row) => row.base),
      ["hex", "dec", "oct", "bin"]
    );
    for (const row of BASE_ROWS) {
      assert.equal(row.rowId, `calc-base-row-${row.base}`);
      assert.equal(row.valueId, `calc-base-${row.base}`);
      assert.equal(row.pressed({ base: row.base }), true);
      assert.equal(row.pressed({ base: "dec" }), row.base === "dec");
    }
  });

  it("labels the width segments with their ids and model state", () => {
    assert.deepEqual(
      WIDTH_SEGMENTS.map((segment) => segment.width),
      [8, 16, 32, 64]
    );
    assert.deepEqual(
      WIDTH_SEGMENTS.map((segment) => segment.id),
      ["calc-width-byte", "calc-width-word", "calc-width-dword", "calc-width-qword"]
    );
    for (const segment of WIDTH_SEGMENTS) {
      assert.equal(segment.pressed({ width: segment.width }), true);
      assert.equal(segment.pressed({ width: 64 }), segment.width === 64);
    }
  });

  it("lists the memory strip keys in display order", () => {
    assert.deepEqual(
      MEMORY_KEYS.map((key) => key.id),
      ["mc", "mr", "m+", "m-", "ms"]
    );
    assert.deepEqual(
      MEMORY_KEYS.map((key) => key.arg),
      ["mc", "mr", "m+", "m-", "ms"]
    );
  });

  it("lists the word operations in display order", () => {
    assert.deepEqual(
      WORD_OPS_KEYS.map((key) => key.id),
      ["not", "lsh", "rsh"]
    );
  });

  it("holds the sixteen scientific function keys", () => {
    const keys = flatten(FUNCTION_KEYS);

    assert.equal(keys.length, 16);
    assert.equal(FUNCTION_KEYS.length, 4);
    for (const row of FUNCTION_KEYS) {
      assert.equal(row.length, 4);
    }
  });
});
