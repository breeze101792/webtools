// programmer.js: BigInt patterns bound to a word width. Behaviour:
// docs/requirements/calculator-app.md §5.
import { describe, it } from "node:test";
import assert from "node:assert/strict";

import * as programmer from "../../../frontend/static/js/apps/calculator/programmer.js";

const { bitStep } = programmer;

const { BASES, WIDTHS } = programmer;

function state(overrides = {}) {
  return { ...programmer.createState(), ...overrides };
}

function type(current, text) {
  let next = current;
  for (const ch of text) {
    next = programmer.digit(next, ch);
  }
  return next;
}

function active(current) {
  return programmer.activeValue(current);
}

function dec(current) {
  return programmer.formatBase(active(current), "dec", current.width, current.signed);
}

function hex(current) {
  return programmer.formatBase(active(current), "hex", current.width, current.signed);
}

function mask(width) {
  return (1n << BigInt(width)) - 1n;
}

describe("masking", () => {
  it("truncates a pattern to each width", () => {
    for (const width of WIDTHS) {
      assert.equal(programmer.patternFrom(-1n, width), mask(width), `width ${width}`);
      assert.equal(programmer.patternFrom(mask(width) + 1n, width), 0n);
      assert.equal(programmer.patternFrom(mask(width), width), mask(width));
    }
  });

  it("keeps every result inside the width", () => {
    let current = state({ width: 8 });
    current = programmer.operator(type(current, "200"), "add");
    current = type(current, "100");
    current = programmer.equals(current);

    assert.equal(active(current), 44n);
  });

  it("masks a wrapped subtraction", () => {
    let current = state({ width: 8 });
    current = programmer.operator(type(current, "0"), "sub");
    current = type(current, "1");
    current = programmer.equals(current);

    assert.equal(active(current), 255n);
    assert.equal(dec(current), "-1");
  });

  it("masks a multiplication", () => {
    let current = state({ width: 8 });
    current = programmer.operator(type(current, "20"), "mul");
    current = type(current, "20");
    current = programmer.equals(current);

    assert.equal(active(current), 144n);
  });

  it("keeps a wider width's value intact at 64 bits", () => {
    let current = state({ width: 64 });
    current = programmer.operator(type(current, "18446744073709551615"), "add");
    current = type(current, "0");
    current = programmer.equals(current);

    assert.equal(active(current), mask(64));
  });

  it("drops the high bits when a digit is appended to a full pattern", () => {
    let current = state({ width: 8 });
    current = type(current, "255");
    assert.equal(active(current), 255n);

    current = programmer.digit(current, "1");

    assert.equal(active(current), 247n);
    assert.equal(current.notice, null);
  });

  it("interprets the top bit as a sign only when signed", () => {
    assert.equal(programmer.interpret(state({ width: 8, signed: true }), 255n), -1n);
    assert.equal(programmer.interpret(state({ width: 8, signed: false }), 255n), 255n);
    assert.equal(programmer.interpret(state({ width: 64, signed: true }), 0n), 0n);
    assert.equal(
      programmer.interpret(state({ width: 64, signed: true }), 1n << 63n),
      -(1n << 63n)
    );
  });

  it("reports the active value as entry, then accumulator, then zero", () => {
    assert.equal(programmer.activeValue(state()), 0n);
    assert.equal(programmer.activeValue(state({ acc: 5n })), 5n);
    assert.equal(programmer.activeValue(state({ acc: 5n, entry: 9n })), 9n);
  });
});

describe("base formatting", () => {
  it("renders HEX in uppercase without leading zeros", () => {
    assert.equal(programmer.formatBase(255n, "hex", 64, true), "FF");
    assert.equal(programmer.formatBase(0n, "hex", 64, true), "0");
    assert.equal(programmer.formatBase(0xdeadbeefn, "hex", 32, true), "DEADBEEF");
    assert.equal(programmer.formatBase(mask(64), "hex", 64, true), "FFFFFFFFFFFFFFFF");
  });

  it("renders HEX and OCT without grouping", () => {
    assert.equal(programmer.formatBase(mask(32), "hex", 32, true), "FFFFFFFF");
    assert.equal(programmer.formatBase(255n, "oct", 64, true), "377");
    assert.equal(programmer.formatBase(0n, "oct", 64, true), "0");
    assert.equal(/\s/.test(programmer.formatBase(0xffffffffn, "hex", 32, true)), false);
    assert.equal(/\s/.test(programmer.formatBase(0xffffffffn, "oct", 32, true)), false);
  });

  it("renders DEC signed and unsigned", () => {
    assert.equal(programmer.formatBase(255n, "dec", 8, true), "-1");
    assert.equal(programmer.formatBase(255n, "dec", 8, false), "255");
    assert.equal(programmer.formatBase(1n << 63n, "dec", 64, true), "-9223372036854775808");
    assert.equal(programmer.formatBase(1n << 63n, "dec", 64, false), "9223372036854775808");
    assert.equal(programmer.formatBase(0n, "dec", 64, true), "0");
    assert.equal(/,/.test(programmer.formatBase(1234567890123n, "dec", 64, true)), false);
  });

  it("groups BIN every four bits from the right", () => {
    assert.equal(programmer.formatBase(255n, "bin", 8, true), "1111 1111");
    assert.equal(programmer.formatBase(0xabcdn, "bin", 16, true), "1010 1011 1100 1101");
    assert.equal(programmer.formatBase(5n, "bin", 64, true), "101");
    assert.equal(programmer.formatBase(0n, "bin", 64, true), "0");
    assert.equal(
      programmer.formatBase(1n << 63n, "bin", 64, true),
      ["1000 0000 0000 0000", "0000 0000 0000 0000", "0000 0000 0000 0000", "0000 0000 0000 0000"].join(" ")
    );
  });

  it("masks the value it is asked to render", () => {
    assert.equal(programmer.formatBase(0x1234n, "hex", 8, true), "34");
  });

  it("names every base and width", () => {
    assert.deepEqual(BASES, ["hex", "dec", "oct", "bin"]);
    assert.deepEqual(WIDTHS, [8, 16, 32, 64]);
    assert.equal(programmer.baseLabel("hex"), "HEX");
    assert.equal(programmer.widthLabel(8), "BYTE");
    assert.equal(programmer.widthLabel(64), "QWORD");
    assert.equal(programmer.operatorLabel("mul"), "×");
    assert.equal(programmer.operatorLabel("mod"), "Mod");
  });
});

describe("immediate execution", () => {
  it("applies each operator as it is pressed", () => {
    let current = state({ width: 8 });
    current = programmer.operator(type(current, "2"), "add");
    current = type(current, "3");
    current = programmer.operator(current, "mul");
    current = type(current, "4");
    current = programmer.equals(current);

    assert.equal(dec(current), "20");
  });

  it("continues from a result on the next operator", () => {
    let current = state({ width: 8 });
    current = programmer.operator(type(current, "2"), "add");
    current = programmer.equals(type(current, "3"));
    current = programmer.operator(current, "mul");
    current = programmer.equals(type(current, "4"));

    assert.equal(dec(current), "20");
  });

  it("chains three operators without precedence", () => {
    let current = state({ width: 8 });
    current = programmer.operator(type(current, "10"), "add");
    current = type(current, "20");
    current = programmer.operator(current, "mul");
    current = type(current, "3");
    current = programmer.operator(current, "sub");
    current = programmer.equals(type(current, "5"));

    assert.equal(dec(current), "85");
  });

  it("keeps the value when the same operator is pressed twice", () => {
    let current = programmer.operator(type(state({ width: 8 }), "2"), "add");
    current = programmer.operator(current, "add");
    current = programmer.equals(type(current, "3"));

    assert.equal(dec(current), "5");
  });

  it("leaves the value unchanged on equals with no pending operator", () => {
    let current = programmer.equals(type(state({ width: 8 }), "9"));

    assert.equal(dec(current), "9");
    assert.equal(current.pending, null);
  });

  it("does not repeat the last operation on a second equals", () => {
    let current = state({ width: 8 });
    current = programmer.operator(type(current, "2"), "add");
    current = programmer.equals(type(current, "3"));
    current = programmer.equals(current);

    assert.equal(dec(current), "5");
  });

  it("starts a new entry and clears the accumulator after equals", () => {
    let current = programmer.equals(type(state({ width: 8 }), "9"));
    current = programmer.digit(current, "7");

    assert.equal(current.acc, null);
    assert.equal(current.entry, 7n);
  });

  it("stores the current value when the first operator is pressed", () => {
    const current = programmer.operator(type(state({ width: 8 }), "42"), "add");

    assert.equal(current.acc, 42n);
    assert.equal(current.entry, null);
    assert.equal(current.pending, "add");
  });
});

describe("division and modulo", () => {
  it("truncates a positive division toward zero", () => {
    let current = state({ width: 64 });
    current = programmer.operator(type(current, "7"), "div");
    current = programmer.equals(type(current, "2"));

    assert.equal(dec(current), "3");
  });

  it("truncates a negative division toward zero", () => {
    let current = state({ width: 64 });
    current = programmer.unary(type(current, "7"), "neg");
    current = programmer.operator(current, "div");
    current = programmer.equals(type(current, "2"));

    assert.equal(dec(current), "-3");
  });

  it("takes the remainder sign from the dividend", () => {
    let current = state({ width: 64 });
    current = programmer.unary(type(current, "7"), "neg");
    current = programmer.operator(current, "mod");
    current = programmer.equals(type(current, "2"));

    assert.equal(dec(current), "-1");
  });

  it("uses the unsigned pattern when the signed flag is off", () => {
    let current = state({ width: 8, signed: false, base: "hex" });
    current = programmer.operator(type(current, "FF"), "div");
    current = programmer.equals(type(current, "2"));

    assert.equal(dec(current), "127");
  });

  it("uses the signed interpretation when the signed flag is on", () => {
    let current = state({ width: 8, signed: true, base: "hex" });
    current = programmer.operator(type(current, "FF"), "div");
    current = programmer.equals(type(current, "2"));

    assert.equal(dec(current), "0");
  });

  it("reports a division by zero from equals", () => {
    let current = state({ width: 8 });
    current = programmer.operator(type(current, "7"), "div");
    current = programmer.equals(type(current, "0"));

    assert.equal(current.error, "div_zero");
    assert.equal(current.pending, "div");
  });

  it("reports a modulo by zero from equals", () => {
    let current = state({ width: 8, base: "hex" });
    current = programmer.operator(type(current, "A"), "mod");
    current = programmer.equals(type(current, "0"));

    assert.equal(current.error, "div_zero");
  });

  it("reports a division by zero when the next operator applies it", () => {
    let current = state({ width: 8 });
    current = programmer.operator(type(current, "7"), "div");
    current = type(current, "0");
    current = programmer.operator(current, "add");

    assert.equal(current.error, "div_zero");
    assert.equal(current.acc, 7n);
    assert.equal(current.pending, "div");
  });

  it("clears the error on the next digit", () => {
    let current = state({ width: 8 });
    current = programmer.operator(type(current, "7"), "div");
    current = programmer.equals(type(current, "0"));
    current = programmer.digit(current, "5");

    assert.equal(current.error, null);
    assert.equal(current.entry, 5n);
  });
});

describe("shifts", () => {
  it("shifts left inside the width", () => {
    let current = state({ width: 8 });
    current = programmer.operator(type(current, "1"), "lsh");
    current = programmer.equals(type(current, "7"));

    assert.equal(hex(current), "80");
  });

  it("shifts out of the width to zero", () => {
    let current = state({ width: 8 });
    current = programmer.operator(type(current, "1"), "lsh");
    current = programmer.equals(type(current, "8"));

    assert.equal(active(current), 0n);
  });

  it("shifts by more than the width to zero", () => {
    let current = state({ width: 8 });
    current = programmer.operator(type(current, "1"), "lsh");
    current = programmer.equals(type(current, "64"));

    assert.equal(active(current), 0n);
  });

  it("shifts right logically on the unsigned pattern", () => {
    let current = state({ width: 8, base: "hex" });
    current = programmer.operator(type(current, "FF"), "rsh");
    current = programmer.equals(type(current, "4"));

    assert.equal(hex(current), "F");
  });

  it("shifts the top bit in as a zero when signed", () => {
    let current = state({ width: 8, base: "hex", signed: true });
    current = programmer.operator(type(current, "80"), "rsh");
    current = programmer.equals(type(current, "1"));

    assert.equal(hex(current), "40");
  });

  it("shifts one bit out to zero", () => {
    let current = state({ width: 8 });
    current = programmer.operator(type(current, "1"), "rsh");
    current = programmer.equals(type(current, "1"));

    assert.equal(active(current), 0n);
  });

  it("applies a pending shift with a zero count on the next operator", () => {
    let current = programmer.operator(type(state({ width: 8 }), "5"), "lsh");
    current = programmer.operator(current, "add");

    assert.equal(current.acc, 5n);
    assert.equal(current.pending, "add");
  });

  it("applies a pending shift with a zero count on equals", () => {
    let current = programmer.operator(type(state({ width: 8 }), "5"), "lsh");
    current = programmer.equals(current);

    assert.equal(active(current), 5n);
    assert.equal(current.pending, null);
  });

  it("applies a pending shift with a zero count before a unary key", () => {
    let current = programmer.operator(type(state({ width: 8 }), "5"), "lsh");
    current = programmer.unary(current, "not");

    assert.equal(hex(current), "FA");
    assert.equal(current.pending, null);
  });

  it("treats a negated count as a huge unsigned count", () => {
    let current = state({ width: 8 });
    current = programmer.operator(type(current, "5"), "lsh");
    current = programmer.unary(type(current, "1"), "neg");
    current = programmer.equals(current);

    assert.equal(active(current), 0n);
  });
});

describe("NOT and negate", () => {
  it("complements the whole width", () => {
    let current = state({ width: 8 });
    current = programmer.unary(type(current, "0"), "not");

    assert.equal(hex(current), "FF");
    assert.equal(dec(current), "-1");
  });

  it("complements at 64 bits", () => {
    let current = state({ width: 64 });
    current = programmer.unary(type(current, "0"), "not");

    assert.equal(active(current), mask(64));
  });

  it("negates as a two's complement", () => {
    let current = state({ width: 8 });
    current = programmer.unary(type(current, "1"), "neg");

    assert.equal(hex(current), "FF");
    assert.equal(dec(current), "-1");
    assert.equal(hex(programmer.unary(current, "neg")), "1");
  });

  it("negates zero to zero", () => {
    const current = programmer.unary(state({ width: 8 }), "neg");

    assert.equal(active(current), 0n);
  });

  it("applies a unary key to the pending entry", () => {
    let current = state({ width: 8 });
    current = programmer.operator(type(current, "1"), "add");
    current = programmer.unary(type(current, "2"), "not");

    assert.equal(current.entry, 253n);
    assert.equal(current.pending, "add");
    assert.equal(current.acc, 1n);
  });

  it("ignores an unknown unary operator", () => {
    const current = state({ width: 8 });

    assert.equal(programmer.unary(current, "negate"), current);
  });
});

describe("width and signed", () => {
  it("re-masks the value and reports a lost set bit", () => {
    let current = state({ width: 16, base: "hex" });
    current = type(current, "1234");
    current = programmer.setWidth(current, 8);

    assert.equal(current.width, 8);
    assert.equal(hex(current), "34");
    assert.equal(current.notice, "truncated");
    assert.equal(programmer.widthLabel(current.width) + " · signed", "BYTE · signed");
  });

  it("reports no notice when no bit is lost", () => {
    let current = state({ width: 16 });
    current = programmer.setWidth(type(current, "7"), 8);

    assert.equal(current.notice, null);
  });

  it("re-masks the entry as well as the accumulator", () => {
    let current = state({ width: 16, base: "hex" });
    current = programmer.operator(type(current, "0"), "add");
    current = type(current, "1234");
    current = programmer.setWidth(current, 8);

    assert.equal(current.entry, 0x34n);
    assert.equal(current.notice, "truncated");
  });

  it("ignores an unknown width and the current width", () => {
    const current = state({ width: 8 });

    assert.equal(programmer.setWidth(current, 12), current);
    assert.equal(programmer.setWidth(current, 8), current);
  });

  it("changes no bits when the signed flag toggles", () => {
    let current = type(state({ width: 8, base: "hex" }), "FF");
    const pattern = active(current);
    current = programmer.setSigned(current, false);

    assert.equal(active(current), pattern);
    assert.equal(current.signed, false);
    assert.equal(programmer.setSigned(current, false), current);
    assert.equal(programmer.setSigned(current, "yes"), current);
  });

  it("keeps the value across a base change", () => {
    let current = type(state({ width: 8 }), "12");
    const pattern = active(current);
    for (const base of BASES) {
      current = programmer.setBase(current, base);
      assert.equal(active(current), pattern);
      assert.equal(current.base, base);
    }
    assert.equal(programmer.setBase(current, "decimal"), current);
  });
});

describe("bit operations", () => {
  it("flips a bit of the accumulator", () => {
    let current = programmer.flipBit(state({ width: 8 }), 0);
    assert.equal(hex(current), "1");

    current = programmer.flipBit(current, 7);
    assert.equal(hex(current), "81");
    assert.equal(dec(current), "-127");
  });

  it("flips a bit twice back to the original value", () => {
    let current = programmer.flipBit(state({ width: 8 }), 3);

    assert.equal(hex(current), "8");
    assert.equal(hex(programmer.flipBit(current, 3)), "0");
  });

  it("ignores a bit at or above the width", () => {
    let current = programmer.flipBit(state({ width: 8 }), 0);
    const frozen = hex(current);

    assert.equal(hex(programmer.flipBit(current, 8)), frozen);
    assert.equal(hex(programmer.flipBit(current, -1)), frozen);
    assert.equal(hex(programmer.flipBit(current, 1.5)), frozen);
  });

  it("flips the pending entry when an operator is waiting", () => {
    let current = programmer.operator(type(state({ width: 8 }), "1"), "add");
    current = programmer.flipBit(type(current, "0"), 2);

    assert.equal(current.entry, 4n);
    assert.equal(current.acc, 1n);
    assert.equal(current.pending, "add");
  });

  it("flips the top enabled bit at 64 bits", () => {
    let current = programmer.flipBit(state({ width: 64 }), 63);

    assert.equal(active(current), 1n << 63n);
    assert.equal(programmer.flipBit(current, 63).acc, 0n);
  });
});

describe("entry housekeeping", () => {
  it("ignores a digit that is invalid in the current base", () => {
    assert.equal(programmer.digit(state({ base: "oct" }), "8").entry, null);
    assert.equal(programmer.digit(state({ base: "bin" }), "2").entry, null);
    assert.equal(programmer.digit(state({ base: "dec" }), "A").entry, null);
    assert.equal(programmer.digit(state({ base: "oct" }), "7").entry, 7n);
    assert.equal(programmer.digit(state({ base: "hex" }), "F").entry, 15n);
  });

  it("clears the entry and drops a lone accumulator", () => {
    let current = type(state({ width: 8 }), "42");
    current = programmer.clearEntry(current);

    assert.equal(current.entry, null);
    assert.equal(current.acc, null);
  });

  it("keeps the accumulator while an operator is pending", () => {
    let current = programmer.operator(type(state({ width: 8 }), "42"), "add");
    current = programmer.clearEntry(type(current, "7"));

    assert.equal(current.entry, null);
    assert.equal(current.acc, 42n);
  });

  it("backspaces one digit in the current base", () => {
    let current = type(state({ width: 8 }), "123");
    assert.equal(programmer.backspace(current).entry, 12n);

    current = type(state({ width: 8, base: "hex" }), "FF");
    assert.equal(programmer.backspace(current).entry, 15n);
  });

  it("leaves an empty entry unchanged on backspace", () => {
    const current = state({ width: 8 });

    assert.equal(programmer.backspace(current), current);
  });

  it("clears the error on backspace", () => {
    let current = state({ width: 8 });
    current = programmer.operator(type(current, "7"), "div");
    current = programmer.equals(type(current, "0"));
    current = programmer.backspace(current);

    assert.equal(current.error, null);
  });

  it("clears values but keeps the width, signed flag and base", () => {
    let current = type(state({ width: 16, signed: false, base: "hex" }), "FF");
    current = programmer.clearAll(current);

    assert.equal(current.acc, null);
    assert.equal(current.entry, null);
    assert.equal(current.pending, null);
    assert.equal(current.width, 16);
    assert.equal(current.signed, false);
    assert.equal(current.base, "hex");
  });
});

describe("conversions", () => {
  it("converts a safe pattern to a number", () => {
    assert.deepEqual(programmer.toNumber(42n, 64, true), { ok: true, value: 42 });
    assert.deepEqual(programmer.toNumber(mask(64), 64, false), {
      ok: false,
      code: "too_large",
    });
  });

  it("refuses a pattern above 2^53 with too_large", () => {
    assert.deepEqual(programmer.toNumber(2n ** 53n - 1n, 64, true), {
      ok: true,
      value: Number.MAX_SAFE_INTEGER,
    });
    assert.deepEqual(programmer.toNumber(2n ** 53n, 64, true), {
      ok: false,
      code: "too_large",
    });
    assert.deepEqual(programmer.toNumber(-(2n ** 53n), 64, true), {
      ok: false,
      code: "too_large",
    });
  });

  it("refuses a 2^63 pattern with too_large in both signednesses", () => {
    const pattern = 1n << 63n;

    assert.deepEqual(programmer.toNumber(pattern, 64, true), {
      ok: false,
      code: "too_large",
    });
    assert.deepEqual(programmer.toNumber(pattern, 64, false), {
      ok: false,
      code: "too_large",
    });
  });

  it("converts the lowest two's-complement value", () => {
    for (const width of WIDTHS) {
      const lowest = -(1n << BigInt(width - 1));
      const converted = programmer.fromNumber(Number(lowest), width);

      assert.equal(converted.ok, true, `width ${width}`);
      assert.equal(converted.value, 1n << BigInt(width - 1));
      const back = programmer.toNumber(converted.value, width, true);
      if (width === 64) {
        assert.deepEqual(back, { ok: false, code: "too_large" });
      } else {
        assert.equal(back.value, Number(lowest));
      }
    }
  });

  it("accepts the highest safe pattern per width", () => {
    assert.deepEqual(programmer.fromNumber(255, 8), { ok: true, value: 255n });
    assert.deepEqual(programmer.fromNumber(65535, 16), { ok: true, value: 65535n });
    assert.deepEqual(programmer.fromNumber(4294967295, 32), {
      ok: true,
      value: 4294967295n,
    });
    assert.deepEqual(programmer.fromNumber(2 ** 53, 64), {
      ok: true,
      value: 2n ** 53n,
    });
  });

  it("refuses an integer outside the width with out_of_range", () => {
    assert.deepEqual(programmer.fromNumber(-129, 8), { ok: false, code: "out_of_range" });
    assert.deepEqual(programmer.fromNumber(256, 8), { ok: false, code: "out_of_range" });
    assert.deepEqual(programmer.fromNumber(2 ** 53, 32), {
      ok: false,
      code: "out_of_range",
    });
    assert.deepEqual(programmer.fromNumber(2 ** 64, 64), {
      ok: false,
      code: "out_of_range",
    });
  });

  it("refuses a non-integer with not_integer", () => {
    for (const bad of [1.5, NaN, Infinity, -Infinity, "5", null, undefined, 1n]) {
      assert.deepEqual(programmer.fromNumber(bad, 64), {
        ok: false,
        code: "not_integer",
      });
    }
  });

  it("round trips a pattern through a number and back", () => {
    let current = state({ width: 8, base: "hex", signed: true });
    current = type(current, "FF");
    const converted = programmer.toNumber(active(current), 8, true);

    assert.equal(converted.value, -1);
    assert.deepEqual(programmer.fromNumber(converted.value, 8), {
      ok: true,
      value: 255n,
    });
  });

  it("reports conversions with their notice codes", () => {
    assert.equal(programmer.toNumber(2n ** 53n, 64, true).code, "too_large");
    assert.equal(programmer.fromNumber(0.5, 64).code, "not_integer");
    assert.equal(programmer.fromNumber(300, 8).code, "out_of_range");
  });

  it("steps the bit ladder by the rendered column count", () => {
    // 8 columns stacked: bit 20 is row 2, column 11 (index 43); up is index 35.
    assert.equal(bitStep(20, "ArrowUp", 8), 28);
    assert.equal(bitStep(20, "ArrowDown", 8), 12);
    // 16 columns split: up is index 27, the same column one row higher.
    assert.equal(bitStep(20, "ArrowUp", 16), 36);
    assert.equal(bitStep(20, "ArrowDown", 16), 4);
    assert.equal(bitStep(20, "ArrowLeft", 16), 21);
    assert.equal(bitStep(20, "ArrowRight", 16), 19);
  });

  it("clamps Home and End to the row the cell sits in", () => {
    assert.equal(bitStep(20, "Home", 16), 31);
    assert.equal(bitStep(20, "End", 16), 16);
    assert.equal(bitStep(20, "Home", 8), 23);
    // The last row of 64 bits in 16 columns is full, so End is bit 0.
    assert.equal(bitStep(5, "End", 16), 0);
  });

  it("refuses a step off the ladder", () => {
    assert.equal(bitStep(63, "ArrowLeft", 8), null);
    assert.equal(bitStep(63, "ArrowUp", 8), null);
    assert.equal(bitStep(0, "ArrowRight", 8), null);
    assert.equal(bitStep(0, "ArrowDown", 8), null);
    assert.equal(bitStep(10, "Enter", 8), null);
  });
});
