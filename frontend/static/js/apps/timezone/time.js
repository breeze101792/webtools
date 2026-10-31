export const WORK_START_HOUR = 9;
export const WORK_END_HOUR = 18;
export const NIGHT_START_HOUR = 22;
export const NIGHT_END_HOUR = 7;
export const MAX_CITIES = 12;
export const HOURS_PER_DAY = 24;
export const TICK_MS = 1000;

const MS_PER_MINUTE = 60 * 1000;
const MS_PER_HOUR = 60 * MS_PER_MINUTE;
const MS_PER_DAY = 24 * MS_PER_HOUR;
const OFFSET_SAMPLE_MS = 36 * MS_PER_HOUR;
const OFFSET_BEFORE_MS = 24 * MS_PER_HOUR;

const WEEKDAYS = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
const MONTHS = [
  "Jan", "Feb", "Mar", "Apr", "May", "Jun",
  "Jul", "Aug", "Sep", "Oct", "Nov", "Dec",
];

const formatters = new Map();

function pad2(value) {
  return String(value).padStart(2, "0");
}

function formatterFor(zone) {
  let formatter = formatters.get(zone);
  if (!formatter) {
    formatter = new Intl.DateTimeFormat("en-US", {
      timeZone: zone,
      hourCycle: "h23",
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
      hour: "2-digit",
      minute: "2-digit",
      second: "2-digit",
    });
    formatters.set(zone, formatter);
  }
  return formatter;
}

export function isZoneAvailable(zone) {
  if (typeof zone !== "string" || !zone) {
    return false;
  }
  try {
    formatterFor(zone);
    return true;
  } catch (error) {
    return false;
  }
}

function weekdayFromDate(year, month, day) {
  return new Date(Date.UTC(year, month - 1, day)).getUTCDay();
}

function dateKey(year, month, day) {
  return `${year}-${pad2(month)}-${pad2(day)}`;
}

export function wallClock(zone, instant) {
  const parts = formatterFor(zone).formatToParts(new Date(instant));
  const values = {};
  for (const part of parts) {
    if (part.type !== "literal") {
      values[part.type] = part.value;
    }
  }
  const year = Number(values.year);
  const month = Number(values.month);
  const day = Number(values.day);
  const hour = Number(values.hour);
  const minute = Number(values.minute);
  const second = Number(values.second);
  return {
    year,
    month,
    day,
    hour,
    minute,
    second,
    weekday: weekdayFromDate(year, month, day),
    dateKey: dateKey(year, month, day),
  };
}

export function offsetMinutes(zone, instant) {
  const wall = wallClock(zone, instant);
  const wallUtc = Date.UTC(
    wall.year, wall.month - 1, wall.day, wall.hour, wall.minute, wall.second
  );
  const floored = Math.floor(instant / 1000) * 1000;
  return (wallUtc - floored) / MS_PER_MINUTE;
}

export function formatUtcOffset(minutes) {
  const sign = minutes < 0 ? "-" : "+";
  const absolute = Math.abs(minutes);
  const hours = Math.floor(absolute / 60);
  const rest = absolute % 60;
  return `UTC${sign}${pad2(hours)}:${pad2(rest)}`;
}

export function relativeOffsetMinutes(cityOffset, referenceOffset) {
  return cityOffset - referenceOffset;
}

export function formatRelativeOffset(minutes) {
  if (minutes === 0) {
    return "Same as reference";
  }
  const sign = minutes < 0 ? "-" : "+";
  const absolute = Math.abs(minutes);
  const hours = Math.floor(absolute / 60);
  const rest = absolute % 60;
  if (hours && rest) {
    return `${sign}${hours}h ${rest}m`;
  }
  if (hours) {
    return `${sign}${hours}h`;
  }
  return `${sign}${rest}m`;
}

export function formatClock(wall, format) {
  if (format === "12h") {
    const hour = wall.hour % 12 || 12;
    const suffix = wall.hour < 12 ? "AM" : "PM";
    return `${hour}:${pad2(wall.minute)}:${pad2(wall.second)} ${suffix}`;
  }
  return `${pad2(wall.hour)}:${pad2(wall.minute)}:${pad2(wall.second)}`;
}

export function formatTime(wall, format) {
  if (format === "12h") {
    const hour = wall.hour % 12 || 12;
    const suffix = wall.hour < 12 ? "AM" : "PM";
    return `${hour}:${pad2(wall.minute)} ${suffix}`;
  }
  return `${pad2(wall.hour)}:${pad2(wall.minute)}`;
}

export function formatCompact(wall, format) {
  if (format === "12h") {
    const hour = wall.hour % 12 || 12;
    const suffix = wall.hour < 12 ? "a" : "p";
    return wall.minute ? `${hour}:${pad2(wall.minute)}${suffix}` : `${hour}${suffix}`;
  }
  return wall.minute ? `${pad2(wall.hour)}:${pad2(wall.minute)}` : pad2(wall.hour);
}

export function formatDate(wall) {
  return `${WEEKDAYS[wall.weekday]} ${wall.day} ${MONTHS[wall.month - 1]} ${wall.year}`;
}

export function formatDateInput(wall) {
  return `${wall.year}-${pad2(wall.month)}-${pad2(wall.day)}`;
}

export function formatTimeInput(wall) {
  return `${pad2(wall.hour)}:${pad2(wall.minute)}`;
}

export function parseDateInput(value) {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value || "");
  if (!match) {
    return null;
  }
  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  if (month < 1 || month > 12 || day < 1 || day > 31) {
    return null;
  }
  return { year, month, day, weekday: weekdayFromDate(year, month, day) };
}

export function parseTimeInput(value) {
  const match = /^(\d{2}):(\d{2})$/.exec(value || "");
  if (!match) {
    return null;
  }
  const hour = Number(match[1]);
  const minute = Number(match[2]);
  if (hour > 23 || minute > 59) {
    return null;
  }
  return { hour, minute };
}

function wallMatches(wall, date, time) {
  return (
    wall.year === date.year &&
    wall.month === date.month &&
    wall.day === date.day &&
    wall.hour === time.hour &&
    wall.minute === time.minute &&
    wall.second === 0
  );
}

export function addCalendarDays(date, amount = 1) {
  const shifted = new Date(Date.UTC(date.year, date.month - 1, date.day) + amount * MS_PER_DAY);
  return {
    year: shifted.getUTCFullYear(),
    month: shifted.getUTCMonth() + 1,
    day: shifted.getUTCDate(),
    weekday: shifted.getUTCDay(),
  };
}

export function resolveWallTime(zone, date, time) {
  const naive = Date.UTC(date.year, date.month - 1, date.day, time.hour, time.minute);
  const offsets = new Set([
    offsetMinutes(zone, naive - OFFSET_SAMPLE_MS),
    offsetMinutes(zone, naive),
    offsetMinutes(zone, naive + OFFSET_SAMPLE_MS),
  ]);

  const candidates = [];
  for (const offset of offsets) {
    const candidate = naive - offset * MS_PER_MINUTE;
    if (wallMatches(wallClock(zone, candidate), date, time)) {
      candidates.push(candidate);
    }
  }

  const requestedWall = {
    year: date.year,
    month: date.month,
    day: date.day,
    hour: time.hour,
    minute: time.minute,
    second: 0,
    weekday: date.weekday,
    dateKey: dateKey(date.year, date.month, date.day),
  };

  if (candidates.length > 0) {
    candidates.sort((a, b) => a - b);
    return {
      instant: candidates[0],
      gap: false,
      fold: candidates.length > 1,
      requestedWall,
      resolvedWall: wallClock(zone, candidates[0]),
    };
  }

  const offsetBefore = offsetMinutes(zone, naive - OFFSET_BEFORE_MS);
  const instant = naive - offsetBefore * MS_PER_MINUTE;
  return {
    instant,
    gap: true,
    fold: false,
    requestedWall,
    resolvedWall: wallClock(zone, instant),
  };
}

export function classifyWall(wall) {
  const weekend = wall.weekday === 0 || wall.weekday === 6;
  const working =
    !weekend && wall.hour >= WORK_START_HOUR && wall.hour < WORK_END_HOUR;
  const night = wall.hour >= NIGHT_START_HOUR || wall.hour < NIGHT_END_HOUR;
  const timeClass = working ? "working" : night ? "night" : "off";
  const phrase = working ? "working hours" : night ? "night" : "off hours";
  return {
    weekend,
    working,
    night,
    timeClass,
    className: working ? "work" : night ? "night" : "off",
    phrase: weekend ? `${phrase}, weekend` : phrase,
  };
}

export function badgeFor(wall) {
  const info = classifyWall(wall);
  if (info.working) {
    return { text: "Working hours", className: "work" };
  }
  if (info.weekend) {
    return { text: "Outside working hours (weekend)", className: "off" };
  }
  if (info.night) {
    return { text: "Outside working hours (night)", className: "night" };
  }
  return { text: "Outside working hours", className: "off" };
}

export function dayDifference(cityWall, referenceWall) {
  const city = Date.UTC(cityWall.year, cityWall.month - 1, cityWall.day);
  const reference = Date.UTC(referenceWall.year, referenceWall.month - 1, referenceWall.day);
  return Math.round((city - reference) / MS_PER_DAY);
}

export function formatDayDifference(days) {
  if (!days) {
    return "";
  }
  if (days === 1 || days === -1) {
    return `${days > 0 ? "+" : "-"}1 day`;
  }
  return `${days > 0 ? "+" : "-"}${Math.abs(days)} days`;
}

export function cityLabel(zone) {
  const remainder = zone.includes("/") ? zone.split("/").slice(1).join("/") : zone;
  return remainder.replaceAll("_", " ");
}

export function formatHours(hours) {
  const rounded = Math.round(hours * 100) / 100;
  return String(rounded);
}

export function buildTimeline(referenceZone, date) {
  const startResult = resolveWallTime(referenceZone, date, { hour: 0, minute: 0 });
  const start = startResult.instant;
  const columns = [];
  for (let index = 0; index < HOURS_PER_DAY; index += 1) {
    columns.push(start + index * MS_PER_HOUR);
  }
  const nextDate = addCalendarDays(date, 1);
  const nextStart = resolveWallTime(referenceZone, nextDate, { hour: 0, minute: 0 }).instant;
  return {
    start,
    columns,
    dayLengthHours: (nextStart - start) / MS_PER_HOUR,
    startResult,
  };
}

export function selectedColumnIndex(meetingInstant, start) {
  if (!Number.isFinite(meetingInstant) || !Number.isFinite(start)) {
    return -1;
  }
  const index = Math.floor((meetingInstant - start) / MS_PER_HOUR);
  return index >= 0 && index < HOURS_PER_DAY ? index : -1;
}

export function nowFloorMinute() {
  return Math.floor(Date.now() / MS_PER_MINUTE) * MS_PER_MINUTE;
}

export function detectZone() {
  let zone = "";
  try {
    zone = Intl.DateTimeFormat().resolvedOptions().timeZone || "";
  } catch (error) {
    zone = "";
  }
  if (zone && isZoneAvailable(zone)) {
    return { zone, detected: true };
  }
  return { zone: "UTC", detected: false };
}

export function detectFormat() {
  let resolved;
  try {
    resolved = Intl.DateTimeFormat().resolvedOptions();
  } catch (error) {
    return "24h";
  }
  if (resolved.hourCycle === "h11" || resolved.hourCycle === "h12") {
    return "12h";
  }
  if (resolved.hourCycle === "h23" || resolved.hourCycle === "h24") {
    return "24h";
  }
  if (resolved.hour12 === false) {
    return "24h";
  }
  return "24h";
}
