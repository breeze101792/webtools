// state.js: app state, mode carry, memory, history, and persistence.
// Behaviour: docs/requirements/calculator-app.md §3.5–§3.7, §6.
import { describe, it } from "node:test";
import assert from "node:assert/strict";

import * as state from "../../../frontend/static/js/apps/calculator/state.js";
import { ACTIONS } from "../../../frontend/static/js/apps/calculator/keys.js";

const DEFAULT_RECORD = {
  v: 1,
  mode: "standard",
  angle: "deg",
  width: 64,
  signed: true,
  memory: null,
};

function make(record = null) {
  return state.createState(record);
}

/** A Programmer state with the session-only input base applied. */
function programmerState({ width = 64, signed = true, base = "dec" } = {}) {
  const current = make({ mode: "programmer", width, signed });
  state.setBase(current, base);
  return current;
}

function act(current, action, arg) {
  state.press(current, arg === undefined ? { action } : { action, arg });
  return current;
}

function type(current, text) {
  for (const ch of text) {
    act(current, ACTIONS.DIGIT, ch);
  }
  return current;
}

/** Replace the expression text, then evaluate it. Mirrors a history reuse. */
function evaluateText(current, text) {
  current.expr = { text, value: null, error: null, status: "entering" };
  act(current, ACTIONS.EQUALS);
  return current;
}

function display(current) {
  return state.displayModel(current);
}

describe("restore and persist", () => {
  it("persists the documented default record", () => {
    assert.deepEqual(state.persistRecord(make()), DEFAULT_RECORD);
    assert.equal(state.STORAGE_KEY, "webtools:calculator:state");
    assert.equal(state.HISTORY_LIMIT, 50);
  });

  it("restores defaults from a missing record", () => {
    const restored = state.restore(null);

    assert.equal(restored.storageOk, true);
    assert.deepEqual(state.persistRecord(restored.state), DEFAULT_RECORD);
  });

  it("restores defaults without touching storage when no record is passed", () => {
    assert.doesNotThrow(() => state.restore());
    const restored = state.restore();

    assert.equal(restored.storageOk, true);
    assert.equal(restored.state.mode, "standard");
  });

  it("falls back to defaults for unparseable storage", () => {
    for (const raw of ["{not json", "", "null", "[]", "42", '"text"']) {
      const restored = state.restore(raw);

      assert.equal(restored.storageOk, true, raw);
      assert.deepEqual(state.persistRecord(restored.state), DEFAULT_RECORD, raw);
    }
  });

  it("keeps every valid field of a stored record", () => {
    const restored = state.restore(
      JSON.stringify({
        v: 1,
        mode: "programmer",
        angle: "grad",
        width: 32,
        signed: false,
        memory: { mode: "programmer", value: "-1", width: 32 },
      })
    );

    assert.equal(restored.storageOk, true);
    assert.equal(restored.state.mode, "programmer");
    assert.equal(restored.state.angle, "grad");
    assert.equal(restored.state.prog.width, 32);
    assert.equal(restored.state.prog.signed, false);
    assert.deepEqual(restored.state.memory, {
      mode: "programmer",
      value: "-1",
      width: 32,
    });
    assert.deepEqual(state.persistRecord(restored.state), {
      v: 1,
      mode: "programmer",
      angle: "grad",
      width: 32,
      signed: false,
      memory: { mode: "programmer", value: "-1", width: 32 },
    });
  });

  it("falls back field by field on a partially invalid record", () => {
    const restored = state.restore(
      JSON.stringify({
        mode: "calculatorish",
        angle: "turns",
        width: 12,
        signed: "yes",
        unknown: "ignored",
      })
    );

    assert.equal(restored.storageOk, true);
    assert.equal(restored.state.mode, "standard");
    assert.equal(restored.state.angle, "deg");
    assert.equal(restored.state.prog.width, 64);
    assert.equal(restored.state.prog.signed, true);
    assert.equal("unknown" in state.persistRecord(restored.state), false);
  });

  it("drops one invalid field without discarding the rest", () => {
    const restored = state.restore(
      JSON.stringify({ mode: "scientific", angle: "rad", width: "wide", signed: false })
    );

    assert.equal(restored.state.mode, "scientific");
    assert.equal(restored.state.angle, "rad");
    assert.equal(restored.state.prog.width, 64);
    assert.equal(restored.state.prog.signed, false);
  });

  it("rejects an invalid memory record but keeps the other fields", () => {
    const cases = [
      null,
      "12",
      [],
      { value: "12" },
      { mode: "nope", value: "12" },
      { mode: "standard" },
      { mode: "standard", value: 12 },
      { mode: "standard", value: "abc" },
      { mode: "programmer", value: "1.5" },
    ];
    for (const memory of cases) {
      const restored = state.restore(JSON.stringify({ mode: "scientific", memory }));

      assert.equal(restored.state.memory, null, JSON.stringify(memory));
      assert.equal(restored.state.mode, "scientific");
    }
  });

  it("keeps a valid memory record without a width", () => {
    const restored = state.restore(
      JSON.stringify({ memory: { mode: "standard", value: "0.30000000000000004" } })
    );

    assert.deepEqual(restored.state.memory, {
      mode: "standard",
      value: "0.30000000000000004",
    });
    assert.deepEqual(state.persistRecord(restored.state).memory, {
      mode: "standard",
      value: "0.30000000000000004",
    });
  });

  it("does not persist history, the 2nd toggle, or the input base", () => {
    const current = make();
    state.setBase(current, "hex");
    act(current, ACTIONS.INV);
    evaluateText(current, "1+1");

    const record = state.persistRecord(current);

    assert.deepEqual(Object.keys(record).sort(), [
      "angle",
      "memory",
      "mode",
      "signed",
      "v",
      "width",
    ]);
  });
});

describe("mode switch", () => {
  it("carries a safe integer into Programmer", () => {
    const current = make();
    evaluateText(current, "42");
    state.setMode(current, "programmer");

    assert.equal(current.notice, null);
    assert.equal(display(current).baseRows.dec, "42");
    assert.equal(current.prog.acc, 42n);
  });

  it("carries a negative integer into Programmer as its two's complement", () => {
    const current = make();
    evaluateText(current, "−1");
    state.setMode(current, "programmer");

    assert.equal(display(current).result, "-1");
    assert.equal(display(current).baseRows.hex, "FFFFFFFFFFFFFFFF");
  });

  it("refuses a non-integer into Programmer and keeps the target value", () => {
    const current = make();
    evaluateText(current, "0.5");
    state.setMode(current, "programmer");

    assert.equal(current.notice.code, "not_integer");
    assert.equal(display(current).noticeText, "Only whole numbers carry into Programmer mode.");
    assert.equal(current.prog.acc, null);
    assert.equal(display(current).result, "0");
  });

  it("refuses an integer outside the width into Programmer", () => {
    const current = make({ width: 8 });
    evaluateText(current, "300");
    state.setMode(current, "programmer");

    assert.equal(current.notice.code, "out_of_range");
    assert.equal(display(current).noticeText, "Value is out of range for 8 bits.");
    assert.equal(display(current).result, "0");
  });

  it("carries the signed pattern out of Programmer", () => {
    const current = programmerState({ width: 8, signed: true, base: "hex" });
    type(current, "FF");
    state.setMode(current, "standard");

    assert.equal(current.notice, null);
    assert.equal(current.expr.value, -1);
    assert.equal(display(current).result, "-1");
  });

  it("carries the unsigned pattern out of Programmer when unsigned", () => {
    const current = programmerState({ width: 8, signed: false, base: "hex" });
    type(current, "FF");
    state.setMode(current, "scientific");

    assert.equal(current.expr.value, 255);
    assert.equal(display(current).result, "255");
  });

  it("refuses a value above 2^53 out of Programmer", () => {
    const current = make({ mode: "programmer", width: 64 });
    current.prog.acc = 1n << 63n;
    state.setMode(current, "standard");

    assert.equal(current.notice.code, "too_large");
    assert.equal(display(current).noticeText, "Value is too large for Standard mode.");
    assert.equal(current.notice.params.mode, "standard");
  });

  it("keeps the target mode's value when a carry is refused", () => {
    const current = make();
    evaluateText(current, "7");
    state.setMode(current, "programmer");
    state.flipBit(current, 63);
    state.setMode(current, "standard");

    assert.equal(current.notice.code, "too_large");
    assert.equal(current.expr.value, 7);
    assert.equal(display(current).result, "7");
  });

  it("shares one expression between Standard and Scientific", () => {
    const current = make();
    type(current, "7");
    act(current, ACTIONS.OPERATOR, "add");
    type(current, "8");
    state.setMode(current, "scientific");

    assert.equal(current.expr.text, "7+8");
    assert.equal(display(current).expression, "7+8");
    assert.equal(current.notice, null);

    state.setMode(current, "standard");
    assert.equal(current.expr.text, "7+8");
    assert.equal(current.notice, null);
  });

  it("ignores the current mode and an unknown mode", () => {
    const current = make();
    state.setMode(current, "standard");
    state.setMode(current, "graphing");

    assert.equal(current.mode, "standard");
  });

  it("resets the 2nd toggle and clears the notice on a switch", () => {
    const current = make({ width: 8 });
    act(current, ACTIONS.INV);
    assert.equal(current.inv, true);

    evaluateText(current, "300");
    state.setMode(current, "programmer");
    assert.equal(display(current).noticeText, "Value is out of range for 8 bits.");

    state.setMode(current, "scientific");
    assert.equal(current.inv, false);
    assert.equal(current.notice, null);
  });

  it("clears the notice on the next keystroke", () => {
    const current = make({ width: 8 });
    evaluateText(current, "300");
    state.setMode(current, "programmer");
    assert.notEqual(display(current).noticeText, "");

    act(current, ACTIONS.DIGIT, "1");

    assert.equal(display(current).noticeText, "");
  });

  it("cycles the angle unit through DEG, RAD and GRAD", () => {
    const current = make();

    for (const expected of ["rad", "grad", "deg"]) {
      act(current, ACTIONS.ANGLE);
      assert.equal(current.angle, expected);
    }
  });

  it("ignores an invalid angle", () => {
    const current = make();
    state.setAngle(current, "turns");

    assert.equal(current.angle, "deg");
  });
});

describe("memory", () => {
  it("stores the current value and tags its mode", () => {
    const current = make();
    evaluateText(current, "12");
    state.memoryAction(current, "ms");

    assert.deepEqual(current.memory, { mode: "standard", value: "12" });
    assert.equal(display(current).memorySet, true);
  });

  it("stores the exact double, not the formatted text", () => {
    const current = make();
    evaluateText(current, "0.1+0.2");
    state.memoryAction(current, "ms");

    assert.equal(current.memory.value, "0.30000000000000004");
    assert.equal(display(current).result, "0.3");
  });

  it("recalls into the other mode through a conversion", () => {
    const current = make();
    evaluateText(current, "12");
    state.memoryAction(current, "ms");
    state.setMode(current, "programmer");
    act(current, ACTIONS.CLEAR);

    state.memoryAction(current, "mr");

    assert.equal(display(current).result, "12");
    assert.equal(current.prog.acc, 12n);
  });

  it("recalls a Programmer memory into Standard as its interpreted value", () => {
    const current = programmerState({ width: 8, base: "hex" });
    type(current, "FF");
    state.memoryAction(current, "ms");

    assert.deepEqual(current.memory, { mode: "programmer", value: "-1", width: 8 });

    state.setMode(current, "standard");
    act(current, ACTIONS.CLEAR);
    state.memoryAction(current, "mr");

    assert.equal(current.expr.value, -1);
    assert.equal(current.expr.text, "-1");
    assert.equal(display(current).result, "-1");
  });

  it("refuses a lossy recall with the not_integer notice", () => {
    const current = make();
    evaluateText(current, "1.5");
    state.memoryAction(current, "ms");
    state.setMode(current, "programmer");

    state.memoryAction(current, "mr");

    assert.equal(current.notice.code, "not_integer");
    assert.equal(display(current).result, "0");
    assert.equal(current.prog.acc, null);
  });

  it("adds and subtracts exact doubles in Standard", () => {
    const current = make();
    evaluateText(current, "0.1");
    state.memoryAction(current, "ms");
    evaluateText(current, "0.2");
    state.memoryAction(current, "m+");

    assert.equal(current.memory.value, String(0.1 + 0.2));

    state.memoryAction(current, "m-");
    assert.equal(current.memory.value, String(0.1 + 0.2 - 0.2));
  });

  it("adds across the numeric towers", () => {
    const current = make();
    evaluateText(current, "10");
    state.memoryAction(current, "ms");
    state.setMode(current, "programmer");
    act(current, ACTIONS.CLEAR);
    type(current, "5");

    state.memoryAction(current, "m+");

    assert.deepEqual(current.memory, { mode: "programmer", value: "15", width: 64 });
  });

  it("subtracts across the numeric towers", () => {
    const current = make();
    evaluateText(current, "10");
    state.memoryAction(current, "ms");
    state.setMode(current, "programmer");
    act(current, ACTIONS.CLEAR);
    type(current, "3");

    state.memoryAction(current, "m-");

    assert.deepEqual(current.memory, { mode: "programmer", value: "7", width: 64 });
  });

  it("refuses MS and M+ while the display is in error", () => {
    const current = make();
    evaluateText(current, "1÷0");
    assert.notEqual(current.expr.error, null);

    state.memoryAction(current, "ms");
    state.memoryAction(current, "m+");

    assert.equal(current.memory, null);
  });

  it("clears the register with MC", () => {
    const current = make();
    evaluateText(current, "5");
    state.memoryAction(current, "ms");
    state.memoryAction(current, "mc");

    assert.equal(current.memory, null);
    assert.equal(display(current).memorySet, false);
  });

  it("does nothing on MR with an empty register", () => {
    const current = make();
    evaluateText(current, "5");
    const before = current.expr;

    state.memoryAction(current, "mr");

    assert.equal(current.expr, before);
  });

  it("survives a persistence round trip", () => {
    const current = make();
    evaluateText(current, "12");
    state.memoryAction(current, "ms");

    const restored = state.restore(JSON.stringify(state.persistRecord(current)));

    assert.deepEqual(restored.state.memory, { mode: "standard", value: "12" });
  });
});

describe("history", () => {
  it("writes one row per evaluation with exact and display values", () => {
    const current = make();
    evaluateText(current, "0.1+0.2");

    assert.deepEqual(current.history.standard, [
      {
        expression: "0.1+0.2",
        result: "0.3",
        value: "0.30000000000000004",
      },
    ]);
  });

  it("round trips 1e+21 through history as an exact literal", () => {
    const current = make();
    act(current, ACTIONS.DIGIT, "1");
    for (let index = 0; index < 21; index += 1) {
      act(current, ACTIONS.DIGIT, "0");
    }
    act(current, ACTIONS.EQUALS);

    assert.equal(display(current).result, "1e+21");
    assert.equal(current.history.standard[0].value, "1e+21");
    assert.equal(current.history.standard[0].result, "1e+21");

    act(current, ACTIONS.CLEAR);
    state.reuseHistory(current, "standard", 0);

    assert.equal(current.expr.text, "1e+21");
    act(current, ACTIONS.EQUALS);
    assert.equal(display(current).result, "1e+21");
    assert.equal(current.expr.value, 1e21);
  });

  it("caps the list at 50 rows and keeps the newest first", () => {
    const current = make();
    for (let index = 0; index < 55; index += 1) {
      act(current, ACTIONS.CLEAR);
      type(current, String(index));
      act(current, ACTIONS.EQUALS);
    }

    assert.equal(current.history.standard.length, 50);
    assert.equal(current.history.standard[0].expression, "54");
    assert.equal(current.history.standard[49].expression, "5");
  });

  it("keeps one list per mode", () => {
    const current = make();
    evaluateText(current, "2");
    state.setMode(current, "scientific");
    evaluateText(current, "3");
    state.setMode(current, "programmer");
    type(current, "2");
    act(current, ACTIONS.OPERATOR, "add");
    type(current, "3");
    act(current, ACTIONS.EQUALS);

    assert.deepEqual(
      current.history.standard.map((row) => row.expression),
      ["2"]
    );
    assert.deepEqual(
      current.history.scientific.map((row) => row.expression),
      ["3"]
    );
    assert.deepEqual(
      current.history.programmer.map((row) => row.expression),
      ["2 + 3"]
    );
  });

  it("writes a Programmer row with its operation and width", () => {
    const current = make({ mode: "programmer", width: 8 });
    type(current, "2");
    act(current, ACTIONS.OPERATOR, "add");
    type(current, "3");
    act(current, ACTIONS.EQUALS);

    assert.deepEqual(current.history.programmer, [
      { expression: "2 + 3", result: "5", value: "5", width: 8 },
    ]);
  });

  it("writes no row for a repeated equals", () => {
    const current = make();
    evaluateText(current, "2+3");
    act(current, ACTIONS.EQUALS);

    assert.equal(current.history.standard.length, 1);
  });

  it("writes no row for a failed evaluation", () => {
    const current = make();
    evaluateText(current, "1÷0");

    assert.equal(current.history.standard.length, 0);
  });

  it("writes no Programmer row when no operation was pending", () => {
    const current = make({ mode: "programmer" });
    type(current, "9");
    act(current, ACTIONS.EQUALS);

    assert.equal(current.history.programmer.length, 0);
  });

  it("clears only the current mode's list", () => {
    const current = make();
    evaluateText(current, "2");
    state.setMode(current, "scientific");
    evaluateText(current, "3");

    state.clearHistory(current);

    assert.equal(current.history.scientific.length, 0);
    assert.equal(current.history.standard.length, 1);
  });

  it("refuses a Programmer history value above 2^53 when reused in Standard", () => {
    const current = make({ mode: "programmer", width: 64 });
    type(current, "9007199254740993");
    act(current, ACTIONS.OPERATOR, "add");
    type(current, "0");
    act(current, ACTIONS.EQUALS);

    state.setMode(current, "standard");
    state.reuseHistory(current, "programmer", 0);

    assert.equal(current.notice.code, "too_large");
    assert.equal(display(current).noticeText, "Value is too large for Standard mode.");
  });

  it("reuses a Standard value in Standard without re-evaluating the expression", () => {
    const current = make();
    evaluateText(current, "1÷3");
    const stored = current.history.standard[0];
    act(current, ACTIONS.CLEAR);

    state.reuseHistory(current, "standard", 0);

    assert.equal(current.expr.text, stored.value);
    assert.equal(current.expr.status, "entering");
    assert.equal(display(current).result, "0.3333333333333333");
  });

  it("clears the notice when a history row is reused", () => {
    const current = programmerState({ width: 16, base: "hex" });
    type(current, "12");
    act(current, ACTIONS.OPERATOR, "add");
    type(current, "34");
    act(current, ACTIONS.EQUALS);
    assert.equal(current.history.programmer.length, 1);

    act(current, ACTIONS.CLEAR);
    type(current, "1234");
    state.setWidth(current, 8);
    assert.notEqual(current.notice, null);

    state.reuseHistory(current, "programmer", 0);

    assert.equal(current.notice, null);
    assert.equal(current.prog.acc, 70n);
    assert.equal(display(current).result, "46");
  });

  it("ignores a missing history row", () => {
    const current = make();

    state.reuseHistory(current, "standard", 3);

    assert.equal(current.expr.text, "");
    assert.equal(current.notice, null);
  });

  it("is not persisted", () => {
    const current = make();
    evaluateText(current, "2");

    assert.equal("history" in state.persistRecord(current), false);
    assert.deepEqual(state.restore(JSON.stringify(state.persistRecord(current))).state.history, {
      standard: [],
      scientific: [],
      programmer: [],
    });
  });
});

describe("displayModel", () => {
  it("describes the empty Standard state", () => {
    const model = display(make());

    assert.equal(model.mode, "standard");
    assert.equal(model.result, "0");
    assert.equal(model.expression, "");
    assert.equal(model.error, null);
    assert.equal(model.noticeText, "");
    assert.equal(model.memorySet, false);
    assert.equal(model.baseRows, null);
    assert.equal(model.bits, null);
    assert.deepEqual(model.historyRows, []);
    assert.equal(model.statusText, "");
  });

  it("stores the literal being typed with MS", () => {
    const current = make();
    type(current, "5");
    act(current, ACTIONS.MEMORY, "ms");

    assert.deepEqual(current.memory, { mode: "standard", value: "5" });
  });

  it("shows the literal being typed in the result line", () => {
    const current = make();
    type(current, "12");

    assert.equal(display(current).result, "12");

    act(current, ACTIONS.OPERATOR, "add");
    assert.equal(display(current).result, "12");

    type(current, "7");
    assert.equal(display(current).result, "7");
  });

  it("appends an equals sign to a result expression", () => {
    const current = make();
    evaluateText(current, "2+3");

    const model = display(current);

    assert.equal(model.result, "5");
    assert.equal(model.expression, "2+3 =");
    assert.deepEqual(model.historyRows, [{ index: 0, expression: "2+3", result: "5" }]);
  });

  it("shows the error copy in place of the result", () => {
    const current = make();
    evaluateText(current, "√(−1)");

    const model = display(current);

    assert.equal(model.error, "domain");
    assert.equal(model.result, "Invalid input for this function");
    assert.equal(model.expression, "√(−1)");
  });

  it("describes the Programmer bases, width and bit ladder", () => {
    const current = programmerState({ width: 8, signed: true, base: "hex" });
    type(current, "A5");

    const model = display(current);

    assert.equal(model.result, "A5");
    assert.deepEqual(model.baseRows, {
      hex: "A5",
      dec: "-91",
      oct: "245",
      bin: "1010 0101",
    });
    assert.equal(model.statusText, "BYTE · signed");
    assert.equal(model.bits.length, 64);
    assert.equal(model.bits[0].index, 63);
    assert.equal(model.bits[63].index, 0);
    assert.equal(model.bits.filter((bit) => bit.enabled).length, 8);
    assert.equal(model.bits.find((bit) => bit.index === 7).set, true);
    assert.equal(model.bits.find((bit) => bit.index === 6).set, false);
  });

  it("marks the unsigned state as text", () => {
    const current = make({ mode: "programmer", width: 64, signed: false });

    assert.equal(display(current).statusText, "QWORD · unsigned");
  });

  it("shows the pending operation in the Programmer expression line", () => {
    const current = make({ mode: "programmer", width: 8 });
    type(current, "7");
    act(current, ACTIONS.OPERATOR, "mul");

    assert.equal(display(current).expression, "7 ×");
  });

  it("renders the notice copy from the code and its params", () => {
    const current = make({ mode: "programmer", width: 16, base: "hex" });
    type(current, "1234");
    state.setWidth(current, 8);

    assert.equal(display(current).noticeText, "Value truncated to 8 bits.");
    assert.equal(current.notice.code, "truncated");
  });
});

describe("width and signed controls", () => {
  it("records the truncation notice through setWidth", () => {
    const current = programmerState({ width: 16, base: "hex" });
    type(current, "1234");
    state.setWidth(current, 8);

    assert.equal(display(current).baseRows.hex, "34");
    assert.equal(display(current).noticeText, "Value truncated to 8 bits.");
  });

  it("ignores an unknown width and an unknown base", () => {
    const current = make({ mode: "programmer" });
    state.setWidth(current, 12);
    state.setBase(current, "decimal");

    assert.equal(current.prog.width, 64);
    assert.equal(current.prog.base, "dec");
  });

  it("changes no bits when signed is toggled", () => {
    const current = programmerState({ width: 8, base: "hex" });
    type(current, "FF");
    state.setSigned(current, false);

    assert.equal(display(current).baseRows.hex, "FF");
    assert.equal(display(current).baseRows.dec, "255");
    assert.equal(display(current).result, "FF");
  });

  it("flips a bit through the app state and moves all four base rows", () => {
    const current = programmerState({ width: 8 });
    state.flipBit(current, 0);
    state.flipBit(current, 7);

    const model = display(current);

    assert.equal(model.result, "-127");
    assert.deepEqual(model.baseRows, {
      hex: "81",
      dec: "-127",
      oct: "201",
      bin: "1000 0001",
    });
  });
});
