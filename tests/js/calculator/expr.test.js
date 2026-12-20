// expr.js: tokenizer, precedence parser, evaluator, and double formatting.
// Behaviour: docs/requirements/calculator-app.md §4, §7.1.
import { describe, it } from "node:test";
import assert from "node:assert/strict";

import {
  MAX_ENTRY_DIGITS,
  MAX_EXPRESSION_TOKENS,
  backspace,
  clear,
  createInput,
  displayExpression,
  evaluate,
  formatNumber,
  press,
} from "../../../frontend/static/js/apps/calculator/expr.js";
import { ACTIONS } from "../../../frontend/static/js/apps/calculator/keys.js";

const DEG = { angle: "deg" };
const RAD = { angle: "rad" };
const GRAD = { angle: "grad" };

const key = (action, arg) => (arg === undefined ? { action } : { action, arg });
const digit = (value) => key(ACTIONS.DIGIT, String(value));
const operator = (arg) => key(ACTIONS.OPERATOR, arg);
const EQUALS = key(ACTIONS.EQUALS);
const DOT = key(ACTIONS.DOT);
const NEGATE = key(ACTIONS.NEGATE);
const PERCENT = key(ACTIONS.PERCENT);
const SQUARE = key(ACTIONS.SQUARE);
const RECIPROCAL = key(ACTIONS.RECIPROCAL);
const FACTORIAL = key(ACTIONS.FACTORIAL);
const POWER = key(ACTIONS.POWER);
const SQRT = key(ACTIONS.SQRT);
const EXP = key(ACTIONS.EXP);
const PAREN_OPEN = key(ACTIONS.PAREN_OPEN);
const PAREN_CLOSE = key(ACTIONS.PAREN_CLOSE);
const PI = key(ACTIONS.CONST_PI);
const CONST_E = key(ACTIONS.CONST_E);
const ANS = key(ACTIONS.ANS);
const SIN = key(ACTIONS.SIN);
const COS = key(ACTIONS.COS);
const TAN = key(ACTIONS.TAN);
const LN = key(ACTIONS.LN);
const LOG10 = key(ACTIONS.LOG10);

/** Feed key records in order and return the final input record. */
function type(keys, options = DEG) {
  return keys.reduce((input, record) => press(input, record, options), createInput());
}

/** Build an input record from typed glyphs, bypassing the key map. */
function fromText(text) {
  return { ...createInput(), text, status: text === "" ? "empty" : "entering" };
}

/** Evaluate a typed expression and return `{value}` or `{code}`. */
function outcome(text, options = DEG) {
  const result = evaluate(fromText(text), options);
  return result.ok ? { value: result.value } : { code: result.code };
}

function value(text, options = DEG) {
  return outcome(text, options).value;
}

function code(text, options = DEG) {
  return outcome(text, options).code;
}

describe("precedence and associativity", () => {
  it("multiplies before it adds", () => {
    assert.equal(value("2+3×4"), 14);
  });

  it("subtracts left to right", () => {
    assert.equal(value("10−3−2"), 5);
  });

  it("divides left to right", () => {
    assert.equal(value("8÷4÷2"), 1);
  });

  it("evaluates power right to left", () => {
    assert.equal(value("2^3^2"), 512);
  });

  it("binds power tighter than unary minus", () => {
    assert.equal(value("−2^2"), -4);
  });

  it("applies unary minus before a parenthesis", () => {
    assert.equal(value("−(2+3)"), -5);
  });

  it("applies unary minus before a function call and a constant", () => {
    assert.equal(value("−√(9)"), -3);
    assert.equal(value("−π"), -Math.PI);
  });

  it("stacks unary minus", () => {
    assert.equal(value("−−3"), 3);
  });

  it("lets a parenthesis override precedence", () => {
    assert.equal(value("(2+3)×4"), 20);
  });

  it("takes a negative exponent without losing the unary minus", () => {
    assert.equal(value("2^−2"), 0.25);
  });

  it("squares a parenthesised negative base", () => {
    assert.equal(value("(−3)^2"), 9);
  });

  it("keeps unary minus outside the power", () => {
    assert.equal(value("−3^2"), -9);
  });

  it("accepts exponential literals from a reused history value", () => {
    assert.equal(value("1e+21"), 1e21);
    assert.equal(value("2.5e-7"), 2.5e-7);
    assert.equal(value("1E3"), 1000);
  });
});

describe("percent contexts", () => {
  it("adds a percentage of the left operand", () => {
    assert.equal(value("200+10%"), 220);
  });

  it("subtracts a percentage of the left operand", () => {
    assert.equal(value("200−10%"), 180);
  });

  it("scales a percentage in multiplication", () => {
    assert.equal(value("50×10%"), 5);
  });

  it("divides by a percentage as a fraction", () => {
    assert.equal(value("200÷10%"), 2000);
  });

  it("treats a bare percentage as a fraction", () => {
    assert.equal(value("10%"), 0.1);
  });

  it("applies the base rule to a parenthesised right operand", () => {
    assert.equal(value("10+(20)%"), 12);
  });

  it("divides by 100 when the percent node is not the whole right operand", () => {
    assert.equal(value("10+2×10%"), 10.2);
  });

  it("applies the base rule once per addition in a chain", () => {
    assert.equal(value("10+10%+10%"), 12.1);
  });

  it("takes a percent key after a result value", () => {
    const input = press(press(type([digit(5), EQUALS]), key(ACTIONS.PERCENT), DEG), EQUALS, DEG);
    assert.equal(input.value, 0.05);
  });
});

describe("function domains", () => {
  it("applies the DEG angle unit", () => {
    assert.ok(Math.abs(value("sin(30)") - 0.5) < 1e-15);
    assert.equal(formatNumber(value("sin(30)")), "0.5");
    assert.ok(Math.abs(value("cos(60)") - 0.5) < 1e-15);
    assert.ok(Math.abs(value("tan(45)") - 1) < 1e-15);
  });

  it("applies the RAD angle unit", () => {
    assert.equal(value("sin(0)", RAD), 0);
    assert.equal(value("cos(0)", RAD), 1);
    assert.ok(Math.abs(value("sin(1)", RAD) - Math.sin(1)) < 1e-15);
  });

  it("applies the GRAD angle unit", () => {
    assert.equal(value("sin(100)", GRAD), 1);
    assert.equal(value("sin(0)", GRAD), 0);
  });

  it("cleans a tiny sine and cosine to zero", () => {
    assert.equal(value("sin(π)", RAD), 0);
    assert.equal(value("cos(90)"), 0);
  });

  it("keeps the sine of a tiny argument", () => {
    assert.ok(value("sin(1e-9)", RAD) > 0);
  });

  it("rejects tan where the cosine is zero", () => {
    assert.equal(code("tan(90)"), "domain");
  });

  it("returns an inverse angle in the current unit", () => {
    assert.ok(Math.abs(value("sin⁻¹(0.5)") - 30) < 1e-12);
    assert.equal(formatNumber(value("sin⁻¹(0.5)")), "30");
    assert.equal(formatNumber(value("tan⁻¹(1)")), "45");
    assert.ok(Math.abs(value("cos⁻¹(0)") - 90) < 1e-12);
    assert.ok(Math.abs(value("sin⁻¹(1)", GRAD) - 100) < 1e-12);
    assert.ok(Math.abs(value("sin⁻¹(1)", RAD) - Math.PI / 2) < 1e-15);
  });

  it("inserts the inverse function when the 2nd toggle is on", () => {
    let input = press(createInput(), SIN, { ...DEG, inv: true });
    assert.equal(input.text, "sin⁻¹(");

    input = press(input, digit(0), DEG);
    input = press(input, DOT, DEG);
    input = press(input, digit(5), DEG);
    input = press(input, PAREN_CLOSE, DEG);

    assert.equal(input.text, "sin⁻¹(0.5)");
    assert.equal(formatNumber(evaluate(input, DEG).value), "30");
  });

  it("rejects an inverse argument outside the unit interval", () => {
    assert.equal(code("sin⁻¹(2)"), "domain");
    assert.equal(code("cos⁻¹(−1.5)"), "domain");
  });

  it("accepts any finite inverse tangent argument", () => {
    assert.ok(Math.abs(value("tan⁻¹(1e300)") - 90) < 1e-6);
  });

  it("rejects the logarithm of a non-positive value", () => {
    assert.equal(code("ln(0)"), "domain");
    assert.equal(code("ln(−1)"), "domain");
    assert.equal(code("log10(0)"), "domain");
    assert.equal(code("log10(−5)"), "domain");
  });

  it("computes the logarithms", () => {
    assert.equal(value("ln(e)"), 1);
    assert.equal(value("log10(1000)"), 3);
    assert.equal(value("log10(1)"), 0);
  });

  it("rejects the square root of a negative value", () => {
    assert.equal(code("√(−1)"), "domain");
    assert.equal(value("√(9)"), 3);
    assert.ok(Math.abs(value("√(2)") - Math.SQRT2) < 1e-15);
  });

  it("builds a call, a constant and a postfix from key records", () => {
    assert.ok(Math.abs(evaluate(type([COS, digit(6), digit(0), PAREN_CLOSE]), DEG).value - 0.5) < 1e-15);
    assert.ok(Math.abs(evaluate(type([TAN, digit(4), digit(5), PAREN_CLOSE]), DEG).value - 1) < 1e-15);
    assert.equal(
      evaluate(type([LOG10, digit(1), digit(0), digit(0), digit(0), PAREN_CLOSE]), DEG).value,
      3
    );
    assert.equal(type([CONST_E]).text, "e");
    assert.equal(evaluate(type([CONST_E]), DEG).value, Math.E);
    assert.equal(evaluate(type([digit(5), FACTORIAL]), DEG).value, 120);
  });

  it("squares and reciprocals as postfix operators", () => {
    assert.equal(value("5²"), 25);
    assert.equal(value("4⁻¹"), 0.25);
    assert.equal(code("0⁻¹"), "div_zero");
  });

  it("takes the exponent key as part of the literal", () => {
    assert.equal(type([digit(2), EXP, digit(3)]).text, "2×10^3");
    assert.equal(evaluate(type([digit(2), EXP, digit(3)]), DEG).value, 2000);
  });

  it("ignores the exponent key without a literal", () => {
    assert.equal(press(createInput(), EXP, DEG).text, "");
    assert.equal(press(type([digit(2), EQUALS]), EXP, DEG).status, "result");
  });

  it("accepts the constants", () => {
    assert.equal(value("π"), Math.PI);
    assert.equal(value("e"), Math.E);
    assert.ok(Math.abs(value("2×π") - 2 * Math.PI) < 1e-15);
  });
});

describe("factorial", () => {
  it("returns 1 for zero", () => {
    assert.equal(value("0!"), 1);
  });

  it("returns 120 for five", () => {
    assert.equal(value("5!"), 120);
  });

  it("returns the largest finite factorial at 170", () => {
    assert.equal(value("170!"), 7.257415615307994e306);
  });

  it("overflows above 170", () => {
    assert.equal(code("171!"), "overflow");
  });

  it("rejects a non-integer argument", () => {
    assert.equal(code("2.5!"), "domain");
  });

  it("rejects a negative argument", () => {
    assert.equal(code("(−1)!"), "domain");
  });

  it("chains postfix operators", () => {
    assert.equal(value("3!!"), 720);
  });
});

describe("power edge cases", () => {
  it("returns 1 for zero to the zero", () => {
    assert.equal(value("0^0"), 1);
  });

  it("rejects zero to a negative power as a division by zero", () => {
    assert.equal(code("0^−1"), "div_zero");
  });

  it("rejects a fractional power of a negative base", () => {
    assert.equal(code("(−8)^0.5"), "domain");
  });

  it("accepts an integer power of a negative base", () => {
    assert.equal(value("(−2)^3"), -8);
  });
});

describe("division by zero and overflow", () => {
  it("reports a division by zero", () => {
    assert.equal(code("1÷0"), "div_zero");
    assert.equal(code("50÷(5−5)"), "div_zero");
  });

  it("reports a non-finite product as an overflow", () => {
    assert.equal(code("1e308×10"), "overflow");
  });

  it("reports a huge power as an overflow", () => {
    assert.equal(code("10^400"), "overflow");
  });

  it("reports a squared overflow as an overflow", () => {
    assert.equal(code("(1e308)²"), "overflow");
  });
});

describe("syntax errors", () => {
  it("rejects an empty expression", () => {
    assert.equal(code(""), "syntax");
  });

  it("rejects a trailing operator", () => {
    assert.equal(code("2+"), "syntax");
  });

  it("rejects a leading multiplication", () => {
    assert.equal(code("×2"), "syntax");
  });

  it("rejects an unclosed parenthesis", () => {
    assert.equal(code("(2+3"), "syntax");
    assert.equal(code("sin(30"), "syntax");
  });

  it("rejects an unmatched closing parenthesis", () => {
    assert.equal(code("2+3)"), "syntax");
  });

  it("rejects an empty pair of parentheses", () => {
    assert.equal(code("()"), "syntax");
  });

  it("rejects a stray postfix operator", () => {
    assert.equal(code("⁻¹"), "syntax");
  });

  it("marks the input as an error and keeps the text", () => {
    const result = evaluate(fromText("2+"), DEG);

    assert.equal(result.ok, false);
    assert.equal(result.code, "syntax");
    assert.equal(result.input.error, "syntax");
    assert.equal(result.input.status, "error");
    assert.equal(result.input.text, "2+");
  });

  it("never throws for user input", () => {
    for (const text of ["", "+", "/", "²", "!%", "sin(", "1..2", "0.0.0"]) {
      assert.doesNotThrow(() => evaluate(fromText(text), DEG));
    }
  });
});

describe("error recovery", () => {
  const errored = () => evaluate(type([digit(1), operator("div"), digit(0)]), DEG).input;

  it("keeps the divide-by-zero code while in error", () => {
    const input = errored();

    assert.equal(input.error, "div_zero");
    assert.equal(input.status, "error");
    assert.equal(evaluate(input, DEG).code, "div_zero");
  });

  it("ignores operators, equals, functions and parentheses while in error", () => {
    const input = errored();

    for (const record of [operator("add"), EQUALS, SIN, PAREN_OPEN, PERCENT, SQUARE, POWER]) {
      assert.equal(press(input, record, DEG), input);
    }
  });

  it("starts a new expression on a digit", () => {
    const next = press(errored(), digit(7), DEG);

    assert.equal(next.text, "7");
    assert.equal(next.error, null);
    assert.equal(next.status, "entering");
  });

  it("starts a new expression on a constant", () => {
    const next = press(errored(), PI, DEG);

    assert.equal(next.text, "π");
    assert.equal(next.error, null);
  });

  it("clears the error on backspace and restores the expression text", () => {
    const next = backspace(errored());

    assert.equal(next.error, null);
    assert.equal(next.text, "1÷0");
    assert.equal(next.status, "entering");
  });

  it("resets everything on clear", () => {
    const next = press(errored(), key(ACTIONS.CLEAR), DEG);

    assert.deepEqual(next, createInput());
    assert.deepEqual(clear(), createInput());
  });
});

describe("input limits", () => {
  it("exports the documented limits", () => {
    assert.equal(MAX_ENTRY_DIGITS, 32);
    assert.equal(MAX_EXPRESSION_TOKENS, 256);
  });

  it("caps a literal at 32 digits", () => {
    let input = createInput();
    for (let index = 0; index < 40; index += 1) {
      input = press(input, digit(7), DEG);
    }

    assert.equal(input.text.length, MAX_ENTRY_DIGITS);
    assert.equal(input.text, "7".repeat(MAX_ENTRY_DIGITS));
  });

  it("counts digits on both sides of the decimal point towards the cap", () => {
    let input = createInput();
    for (let index = 0; index < 32; index += 1) {
      input = press(input, digit(7), DEG);
    }
    input = press(input, DOT, DEG);
    input = press(input, digit(1), DEG);

    assert.equal(input.text, `${"7".repeat(32)}.`);
  });

  it("ignores a second decimal point in the same literal", () => {
    const input = type([digit(1), DOT, DOT, digit(2), DOT]);

    assert.equal(input.text, "1.2");
  });

  it("starts a literal with a leading zero for a bare decimal point", () => {
    assert.equal(press(createInput(), DOT, DEG).text, "0.");
  });

  it("ignores a digit after an exponential literal", () => {
    const input = press(fromText("1e+21"), digit(5), DEG);

    assert.equal(input.text, "1e+21");
  });

  it("caps the expression at 256 tokens", () => {
    let input = createInput();
    for (let index = 0; index < 400; index += 1) {
      input = press(input, digit(1), DEG);
      input = press(input, operator("add"), DEG);
    }

    assert.equal(input.text.length, MAX_EXPRESSION_TOKENS);
    const frozen = input.text;
    input = press(input, digit(1), DEG);
    assert.equal(input.text, frozen);
  });

  it("counts a function call as one token", () => {
    let input = createInput();
    for (let index = 0; index < 200; index += 1) {
      input = press(input, SIN, DEG);
      input = press(input, PAREN_CLOSE, DEG);
    }
    const frozen = input.text;
    assert.ok(frozen.length > 0);
    for (let index = 0; index < 50; index += 1) {
      input = press(input, SIN, DEG);
      input = press(input, PAREN_CLOSE, DEG);
    }

    assert.equal(input.text, frozen);
  });
});

describe("backspace and clear", () => {
  it("removes one digit", () => {
    assert.equal(backspace(type([digit(1), digit(2), digit(3)])).text, "12");
  });

  it("removes a whole function call token", () => {
    assert.equal(backspace(type([digit(1), operator("add"), SIN])).text, "1+");
    assert.equal(backspace(type([digit(1), operator("add"), LN])).text, "1+");
    assert.equal(backspace(type([digit(1), operator("add"), SQRT])).text, "1+");
  });

  it("removes a whole exponent marker", () => {
    assert.equal(backspace(type([digit(2), EXP])).text, "2");
  });

  it("removes a whole postfix operator", () => {
    assert.equal(backspace(type([digit(2), SQUARE])).text, "2");
    assert.equal(backspace(type([digit(2), RECIPROCAL])).text, "2");
  });

  it("leaves an empty input unchanged", () => {
    const input = createInput();
    assert.equal(backspace(input), input);
  });

  it("sets the status to empty when the last token goes", () => {
    const input = backspace(type([digit(1), operator("add")]));

    assert.equal(input.text, "1");
    assert.equal(input.status, "entering");
    assert.equal(backspace(input).status, "empty");
    assert.equal(backspace(input).value, null);
  });

  it("clears the whole expression", () => {
    const input = press(type([digit(1), operator("add"), digit(2)]), key(ACTIONS.CLEAR), DEG);

    assert.deepEqual(input, createInput());
  });

  it("clears only the literal in progress on clear entry", () => {
    const input = press(type([digit(1), operator("add"), digit(2), digit(3)]), key(ACTIONS.CLEAR_ENTRY), DEG);

    assert.equal(input.text, "1+");
  });

  it("does nothing on clear entry without a literal in progress", () => {
    const input = type([digit(1), operator("add")]);

    assert.equal(press(input, key(ACTIONS.CLEAR_ENTRY), DEG), input);
  });
});

describe("result handling", () => {
  it("marks the input as a result and keeps the expression", () => {
    const input = press(type([digit(2), operator("add"), digit(3)]), EQUALS, DEG);

    assert.equal(input.status, "result");
    assert.equal(input.value, 5);
    assert.equal(input.text, "2+3");
  });

  it("ignores a second equals without new input", () => {
    const first = press(type([digit(2), operator("add"), digit(3)]), EQUALS, DEG);

    assert.deepEqual(press(first, EQUALS, DEG), first);
  });

  it("starts a new expression on a digit after a result", () => {
    const result = press(type([digit(2), operator("add"), digit(3)]), EQUALS, DEG);

    assert.equal(press(result, digit(7), DEG).text, "7");
  });

  it("continues from a result on an operator", () => {
    const result = press(type([digit(2), operator("add"), digit(3)]), EQUALS, DEG);
    const continued = press(result, operator("mul"), DEG);

    assert.equal(continued.text, "5×");
    assert.equal(evaluate(press(continued, digit(4), DEG), DEG).value, 20);
  });

  it("inserts Ans as the last result", () => {
    const result = press(type([digit(2), operator("add"), digit(3)]), EQUALS, DEG);
    const input = press(press(result, operator("mul"), DEG), ANS, { ...DEG, ans: 5 });

    assert.equal(input.text, "5×5");
    assert.equal(evaluate(input, DEG).value, 25);
  });

  it("ignores an operator where an operand is expected unless it is a minus", () => {
    assert.equal(press(createInput(), operator("add"), DEG).text, "");
    assert.equal(press(createInput(), operator("mul"), DEG).text, "");
    assert.equal(press(createInput(), POWER, DEG).text, "");
    assert.equal(press(createInput(), operator("sub"), DEG).text, "−");
  });

  it("toggles a leading minus on the literal in progress", () => {
    const negative = press(type([digit(2)]), NEGATE, DEG);

    assert.equal(negative.text, "−2");
    assert.equal(press(negative, NEGATE, DEG).text, "2");
  });

  it("negates a result and starts a new expression", () => {
    const result = press(type([digit(5), EQUALS]), NEGATE, DEG);

    assert.equal(result.text, "−5");
    assert.equal(result.value, -5);
    assert.equal(result.status, "entering");
  });

  it("never inserts a double minus", () => {
    const input = press(press(type([digit(2)]), NEGATE, DEG), NEGATE, DEG);

    assert.equal(input.text.includes("−−"), false);
  });

  it("throws on an unknown action", () => {
    assert.throws(() => press(createInput(), { action: "not_an_action" }, DEG), /Unknown calculator action/);
  });

  it("ignores a key owned by another mode", () => {
    for (const action of [ACTIONS.INV, ACTIONS.ANGLE, ACTIONS.MEMORY, ACTIONS.BASE, ACTIONS.WIDTH]) {
      assert.equal(press(createInput(), key(action), DEG).text, "");
    }
  });
});

describe("formatNumber", () => {
  it("renders both zeros as a bare zero", () => {
    assert.equal(formatNumber(0), "0");
    assert.equal(formatNumber(-0), "0");
  });

  it("hides the double remainder of 0.1 + 0.2", () => {
    const result = evaluate(fromText("0.1+0.2"), DEG);

    assert.equal(result.value, 0.30000000000000004);
    assert.equal(formatNumber(result.value), "0.3");
  });

  it("keeps 16 significant digits", () => {
    assert.equal(formatNumber(1 / 3), "0.3333333333333333");
    assert.equal(formatNumber(0.1 + 0.7), "0.7999999999999999");
    assert.equal(formatNumber(Number.MAX_SAFE_INTEGER), "9007199254740991");
    assert.equal(formatNumber(0.49999999999999994), "0.4999999999999999");
    assert.equal(formatNumber(123456789012345678), "1.234567890123457e+17");
  });

  it("switches to exponential at 1e16", () => {
    assert.equal(formatNumber(1e15), "1000000000000000");
    assert.equal(formatNumber(9999999999999998), "9999999999999998");
    assert.equal(formatNumber(1e16), "1e+16");
    assert.equal(formatNumber(1.5e16), "1.5e+16");
  });

  it("switches to exponential below 1e-6", () => {
    assert.equal(formatNumber(1e-6), "0.000001");
    assert.equal(formatNumber(1.234e-6), "0.000001234");
    assert.equal(formatNumber(1e-7), "1e-7");
    assert.equal(formatNumber(1.5e-7), "1.5e-7");
    assert.equal(formatNumber(-1e-7), "-1e-7");
  });

  it("always signs the exponent and never pads it", () => {
    assert.equal(formatNumber(1.234567890123456e21), "1.234567890123456e+21");
    assert.equal(formatNumber(1e21), "1e+21");
    assert.match(formatNumber(1e16), /e\+16$/);
    assert.match(formatNumber(1e-7), /e-7$/);
  });

  it("trims trailing zeros and a trailing point", () => {
    assert.equal(formatNumber(0.5), "0.5");
    assert.equal(formatNumber(100), "100");
    assert.equal(formatNumber(-2.5), "-2.5");
    assert.equal(formatNumber(1.25e2), "125");
  });

  it("never groups digits", () => {
    for (const text of [
      formatNumber(1234567.5),
      formatNumber(1234567890123456),
      formatNumber(1e21),
    ]) {
      assert.equal(/[,\s\u00a0\u202f]/.test(text), false, text);
    }
    assert.equal(formatNumber(1234567.5), "1234567.5");
    assert.equal(formatNumber(1234567890123456), "1234567890123456");
  });

  it("formats the result of a continued operation from the stored double", () => {
    const result = evaluate(fromText("0.1+0.2"), DEG);
    const continued = press(result.input, operator("mul"), DEG);

    assert.equal(continued.text.startsWith("0.30000000000000004"), true);
    assert.equal(evaluate(press(continued, digit(3), DEG), DEG).value, 0.9000000000000001);
  });
});

describe("displayExpression", () => {
  it("normalises the ASCII operators to glyphs", () => {
    assert.equal(displayExpression("2*3/4"), "2×3÷4");
    assert.equal(displayExpression("sqrt(9)"), "√(9)");
    assert.equal(displayExpression("sin(30)"), "sin(30)");
  });

  it("returns an empty string for empty input", () => {
    assert.equal(displayExpression(""), "");
    assert.equal(displayExpression(null), "");
    assert.equal(displayExpression(undefined), "");
  });
});
