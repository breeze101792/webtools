// Error and notice vocabulary. One code, one meaning, one copy string each.
export const ERR = Object.freeze({
  DIV_ZERO: "div_zero",
  DOMAIN: "domain",
  OVERFLOW: "overflow",
  SYNTAX: "syntax",
});

export const NOTICE = Object.freeze({
  TOO_LARGE: "too_large",
  NOT_INTEGER: "not_integer",
  OUT_OF_RANGE: "out_of_range",
  TRUNCATED: "truncated",
});

const MODE_LABELS = Object.freeze({
  standard: "Standard",
  scientific: "Scientific",
  programmer: "Programmer",
});

export const ERROR_MESSAGES = Object.freeze({
  [ERR.DIV_ZERO]: "Cannot divide by zero",
  [ERR.DOMAIN]: "Invalid input for this function",
  [ERR.OVERFLOW]: "The result is too large",
  [ERR.SYNTAX]: "The expression is not complete",
});

export const NOTICE_MESSAGES = Object.freeze({
  [NOTICE.TOO_LARGE]: (params) =>
    `Value is too large for ${MODE_LABELS[params.mode]} mode.`,
  [NOTICE.NOT_INTEGER]: () => "Only whole numbers carry into Programmer mode.",
  [NOTICE.OUT_OF_RANGE]: (params) =>
    `Value is out of range for ${params.width} bits.`,
  [NOTICE.TRUNCATED]: (params) =>
    `Value truncated to ${params.width} bits.`,
});

export function errorMessage(code) {
  return ERROR_MESSAGES[code] || "";
}

export function noticeMessage(code, params) {
  const message = NOTICE_MESSAGES[code];
  if (!message) {
    return "";
  }
  return message(params || {});
}
