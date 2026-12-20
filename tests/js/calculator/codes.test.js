// codes.js: one code, one meaning, one copy string each. Copy is fixed by
// docs/requirements/calculator-app.md §7.1 and §7.2.
import { describe, it } from "node:test";
import assert from "node:assert/strict";

import {
  ERR,
  ERROR_MESSAGES,
  NOTICE,
  NOTICE_MESSAGES,
  errorMessage,
  noticeMessage,
} from "../../../frontend/static/js/apps/calculator/codes.js";
import * as expr from "../../../frontend/static/js/apps/calculator/expr.js";
import * as programmer from "../../../frontend/static/js/apps/calculator/programmer.js";
import * as state from "../../../frontend/static/js/apps/calculator/state.js";
import { ACTIONS } from "../../../frontend/static/js/apps/calculator/keys.js";

const ERR_CODES = Object.values(ERR);
const NOTICE_CODES = Object.values(NOTICE);

function fromText(text) {
  return { ...expr.createInput(), text, status: "entering" };
}

function expressionCode(text) {
  const result = expr.evaluate(fromText(text), { angle: "deg" });
  return result.ok ? null : result.code;
}

/** Drive the app state with an expression string in the double tower. */
function evaluateText(current, text) {
  current.expr = fromText(text);
  state.press(current, { action: ACTIONS.EQUALS });
  return current;
}

describe("code vocabulary", () => {
  it("keeps four error codes and four notice codes", () => {
    assert.deepEqual(ERR_CODES.sort(), ["div_zero", "domain", "overflow", "syntax"]);
    assert.deepEqual(NOTICE_CODES.sort(), [
      "not_integer",
      "out_of_range",
      "too_large",
      "truncated",
    ]);
  });

  it("gives every error code exactly one message", () => {
    assert.equal(Object.keys(ERROR_MESSAGES).length, ERR_CODES.length);
    for (const code of ERR_CODES) {
      assert.equal(typeof ERROR_MESSAGES[code], "string", code);
      assert.ok(ERROR_MESSAGES[code].length > 0, code);
    }
  });

  it("gives every notice code exactly one message builder", () => {
    assert.equal(Object.keys(NOTICE_MESSAGES).length, NOTICE_CODES.length);
    for (const code of NOTICE_CODES) {
      assert.equal(typeof NOTICE_MESSAGES[code], "function", code);
    }
  });

  it("keeps no message for a code that does not exist", () => {
    for (const messageCode of Object.keys(ERROR_MESSAGES)) {
      assert.equal(ERR_CODES.includes(messageCode), true, messageCode);
    }
    for (const messageCode of Object.keys(NOTICE_MESSAGES)) {
      assert.equal(NOTICE_CODES.includes(messageCode), true, messageCode);
    }
  });

  it("carries the requirements copy verbatim", () => {
    assert.equal(errorMessage(ERR.DIV_ZERO), "Cannot divide by zero");
    assert.equal(errorMessage(ERR.DOMAIN), "Invalid input for this function");
    assert.equal(errorMessage(ERR.OVERFLOW), "The result is too large");
    assert.equal(errorMessage(ERR.SYNTAX), "The expression is not complete");
  });

  it("renders the notice placeholders", () => {
    assert.equal(
      noticeMessage(NOTICE.TOO_LARGE, { mode: "standard" }),
      "Value is too large for Standard mode."
    );
    assert.equal(
      noticeMessage(NOTICE.TOO_LARGE, { mode: "scientific" }),
      "Value is too large for Scientific mode."
    );
    assert.equal(
      noticeMessage(NOTICE.NOT_INTEGER),
      "Only whole numbers carry into Programmer mode."
    );
    assert.equal(
      noticeMessage(NOTICE.OUT_OF_RANGE, { width: 8 }),
      "Value is out of range for 8 bits."
    );
    assert.equal(
      noticeMessage(NOTICE.OUT_OF_RANGE, { width: 64 }),
      "Value is out of range for 64 bits."
    );
    assert.equal(noticeMessage(NOTICE.TRUNCATED, { width: 16 }), "Value truncated to 16 bits.");
  });

  it("never renders a message for an unknown code", () => {
    assert.equal(errorMessage("not_a_code"), "");
    assert.equal(errorMessage(undefined), "");
    assert.equal(noticeMessage("not_a_code"), "");
    assert.equal(noticeMessage(undefined), "");
    assert.equal(noticeMessage(NOTICE.TRUNCATED), "Value truncated to undefined bits.");
  });
});

describe("code reachability", () => {
  it("produces every code from a vector in the test plan", () => {
    const produced = new Set();

    produced.add(expressionCode("1÷0"));
    produced.add(expressionCode("√(−1)"));
    produced.add(expressionCode("171!"));
    produced.add(expressionCode("2+"));

    let current = { ...programmer.createState(), width: 8 };
    current = programmer.operator(programmer.digit(current, "7"), "div");
    current = programmer.digit(current, "0");
    current = programmer.equals(current);
    produced.add(current.error);

    let carried = state.createState(null);
    evaluateText(carried, "0.5");
    state.setMode(carried, "programmer");
    produced.add(carried.notice.code);

    carried = state.createState(null);
    carried.prog.width = 8;
    evaluateText(carried, "300");
    state.setMode(carried, "programmer");
    produced.add(carried.notice.code);

    carried = state.createState(null);
    state.setMode(carried, "programmer");
    carried.prog.width = 64;
    carried.prog.acc = 1n << 63n;
    state.setMode(carried, "standard");
    produced.add(carried.notice.code);

    let truncatedState = { ...programmer.createState(), width: 16, base: "hex" };
    for (const ch of "1234") {
      truncatedState = programmer.digit(truncatedState, ch);
    }
    truncatedState = programmer.setWidth(truncatedState, 8);
    produced.add(truncatedState.notice);

    produced.delete(null);
    assert.deepEqual(
      [...produced].sort(),
      [...ERR_CODES, ...NOTICE_CODES].sort()
    );
  });

  it("resolves each produced code through its message table", () => {
    for (const code of ERR_CODES) {
      assert.equal(errorMessage(code), ERROR_MESSAGES[code]);
    }
    for (const code of NOTICE_CODES) {
      assert.equal(typeof noticeMessage(code, { mode: "standard", width: 8 }), "string");
      assert.ok(noticeMessage(code, { mode: "standard", width: 8 }).length > 0, code);
    }
  });
});
