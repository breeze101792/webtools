import {
  MAX_CITIES,
  TICK_MS,
  detectFormat,
  detectZone,
  formatDateInput,
  formatTimeInput,
  isZoneAvailable,
  nowFloorMinute,
  parseDateInput,
  parseTimeInput,
  resolveWallTime,
  wallClock,
} from "./time.js";
import {
  applySettings,
  createState,
  loadSettings,
  referenceZone,
  saveSettings,
} from "./state.js";
import {
  meetingAnnouncement,
  renderAll,
  renderLoadError,
  renderLoading,
  renderTick,
  setChip,
  setPendingLock,
} from "./render.js";

const ANNOUNCE_DELAY_MS = 500;

const elements = {
  reference: document.getElementById("tz-reference"),
  clock: document.getElementById("tz-clock"),
  today: document.getElementById("tz-today"),
  offset: document.getElementById("tz-offset"),
  count: document.getElementById("tz-count"),
  format: document.getElementById("tz-format"),
  content: document.getElementById("tz-content"),
  loading: document.getElementById("tz-loading"),
  loadError: document.getElementById("tz-load-error"),
  retry: document.getElementById("tz-retry"),
  ready: document.querySelector(".tz-ready"),
  cities: document.getElementById("tz-cities"),
  add: document.getElementById("tz-add"),
  limit: document.getElementById("tz-limit"),
  firstHint: document.getElementById("tz-first-hint"),
  oneHint: document.getElementById("tz-one-hint"),
  warning: document.getElementById("tz-warning"),
  empty: document.getElementById("tz-empty"),
  useMyZone: document.getElementById("tz-use-my-zone"),
  dateLabel: document.getElementById("tz-date-label"),
  date: document.getElementById("tz-date"),
  timeLabel: document.getElementById("tz-time-label"),
  time: document.getElementById("tz-time"),
  now: document.getElementById("tz-now"),
  meetingSummary: document.getElementById("tz-meeting-summary"),
  announcer: document.getElementById("tz-meeting-announcer"),
  workingCount: document.getElementById("tz-working-count"),
  notice: document.getElementById("tz-notice"),
  timelineSection: document.getElementById("tz-timeline-section"),
  timelineScroll: document.getElementById("tz-timeline-scroll"),
  timeline: document.getElementById("tz-timeline"),
  dstNote: document.getElementById("tz-dst-note"),
  overlapHint: document.getElementById("tz-overlap-hint"),
  legend: document.getElementById("tz-legend"),
  saveState: document.getElementById("tz-save-state"),
};

const state = createState();
let tickTimer = null;
let announceTimer = null;
let pending = false;
let formatPending = false;
let loaded = false;

const handlers = {
  setReference,
  removeCity,
};

function stopTicking() {
  if (tickTimer !== null) {
    clearInterval(tickTimer);
    tickTimer = null;
  }
}

function startTicking() {
  stopTicking();
  if (document.visibilityState === "hidden") {
    return;
  }
  tickTimer = setInterval(() => {
    renderTick(elements, state, Date.now());
  }, TICK_MS);
}

function refresh() {
  renderAll(elements, state, Date.now(), handlers);
  elements.format.disabled = !state.ready || pending || formatPending;
  setPendingLock(elements, pending);
}

function clearAfterSave() {
  state.warnings = [];
  state.detectionWarning = false;
  state.citiesUnpersisted = false;
}

function saveErrorMessage(error, fallback) {
  if (error && error.status === 0) {
    return error.message;
  }
  return fallback;
}

function rowFor(zone) {
  for (const item of elements.cities.children) {
    if (item.dataset.zone === zone) {
      return item;
    }
  }
  return null;
}

function syncInputsToInstant() {
  const zone = referenceZone(state);
  if (!zone || state.meetingInstant === null || !isZoneAvailable(zone)) {
    return;
  }
  state.gap = false;
  state.fold = false;
  state.requestedWall = null;
  state.resolvedWall = null;
  const wall = wallClock(zone, state.meetingInstant);
  state.dateValue = formatDateInput(wall);
  state.timeValue = formatTimeInput(wall);
  state.timelineDate = {
    year: wall.year,
    month: wall.month,
    day: wall.day,
    weekday: wall.weekday,
  };
}

function ensureMeeting() {
  const zone = referenceZone(state);
  if (
    state.meetingInstant === null &&
    state.timelineDate === null &&
    zone &&
    isZoneAvailable(zone)
  ) {
    setMeetingFromNow();
  }
}

function setMeetingFromNow() {
  const zone = referenceZone(state);
  if (!zone) {
    return;
  }
  if (!isZoneAvailable(zone)) {
    state.meetingInstant = null;
    state.dateValue = "";
    state.timeValue = "";
    state.timelineDate = null;
    state.gap = false;
    state.fold = false;
    state.requestedWall = null;
    state.resolvedWall = null;
    return;
  }
  const instant = nowFloorMinute();
  state.meetingInstant = instant;
  state.gap = false;
  state.fold = false;
  state.requestedWall = null;
  state.resolvedWall = null;
  syncInputsToInstant();
}

function scheduleAnnouncement() {
  clearTimeout(announceTimer);
  announceTimer = setTimeout(() => {
    elements.announcer.textContent = meetingAnnouncement(state);
  }, ANNOUNCE_DELAY_MS);
}

function applyInputs() {
  state.dateValue = elements.date.value;
  state.timeValue = elements.time.value;
  const date = parseDateInput(state.dateValue);
  const time = parseTimeInput(state.timeValue);
  const zone = referenceZone(state);

  if (!date || !time || !zone || !isZoneAvailable(zone)) {
    state.meetingInstant = null;
    state.gap = false;
    state.fold = false;
    state.requestedWall = null;
    state.resolvedWall = null;
    return;
  }

  const result = resolveWallTime(zone, date, time);
  state.meetingInstant = result.instant;
  state.gap = result.gap;
  state.fold = result.fold;
  state.requestedWall = result.requestedWall;
  state.resolvedWall = result.resolvedWall;
  state.timelineDate = {
    year: date.year,
    month: date.month,
    day: date.day,
    weekday: date.weekday,
  };
}

async function addCity(zone) {
  if (pending || !state.ready || !zone) {
    return;
  }
  if (state.cities.includes(zone) || state.cities.length >= MAX_CITIES) {
    elements.add.value = "";
    return;
  }

  pending = true;
  setChip(elements.saveState, "Saving…", "saving");
  refresh();

  try {
    const data = await saveSettings({ cities: [...state.cities, zone] });
    applySettings(state, data);
    clearAfterSave();
    state.firstVisitHint = false;
    ensureMeeting();
    pending = false;
    refresh();
    setChip(elements.saveState, "Saved.", "saved");
    const item = rowFor(zone);
    if (item) {
      item.focus();
      item.scrollIntoView({ block: "nearest" });
    }
  } catch (error) {
    pending = false;
    refresh();
    setChip(
      elements.saveState,
      saveErrorMessage(
        error,
        "Could not save your cities. The previous list is still in place."
      ),
      "error"
    );
    elements.add.focus();
  }
}

async function removeCity(zone) {
  const index = state.cities.indexOf(zone);
  if (pending || index < 0) {
    return;
  }

  pending = true;
  setChip(elements.saveState, "Saving…", "saving");
  refresh();

  try {
    const data = await saveSettings({
      cities: state.cities.filter((item) => item !== zone),
    });
    applySettings(state, data);
    clearAfterSave();
    state.firstVisitHint = false;
    ensureMeeting();
    if (index === 0 && state.meetingInstant !== null) {
      syncInputsToInstant();
    }
    if (state.cities.length === 0) {
      state.meetingInstant = null;
      state.dateValue = "";
      state.timeValue = "";
      state.timelineDate = null;
      state.gap = false;
      state.fold = false;
      state.requestedWall = null;
      state.resolvedWall = null;
    }
    pending = false;
    refresh();
    setChip(elements.saveState, "Saved.", "saved");

    if (state.cities.length === 0) {
      elements.useMyZone.focus();
      return;
    }
    const targetIndex = Math.min(index, state.cities.length - 1);
    const item = rowFor(state.cities[targetIndex]);
    const button = item ? item.querySelector('[data-action="remove"]') : null;
    (button || elements.add).focus();
  } catch (error) {
    pending = false;
    refresh();
    setChip(
      elements.saveState,
      saveErrorMessage(
        error,
        "Could not save your cities. The previous list is still in place."
      ),
      "error"
    );
    const item = rowFor(zone);
    const button = item ? item.querySelector('[data-action="remove"]') : null;
    (button || elements.add).focus();
  }
}

async function setReference(zone) {
  const index = state.cities.indexOf(zone);
  if (pending || index <= 0) {
    return;
  }

  pending = true;
  setChip(elements.saveState, "Saving…", "saving");
  refresh();

  try {
    const data = await saveSettings({
      cities: [zone, ...state.cities.filter((item) => item !== zone)],
    });
    applySettings(state, data);
    clearAfterSave();
    state.firstVisitHint = false;
    ensureMeeting();
    if (state.meetingInstant !== null) {
      syncInputsToInstant();
    }
    pending = false;
    refresh();
    setChip(elements.saveState, "Saved.", "saved");
    const item = rowFor(zone);
    if (item) {
      item.focus();
      item.scrollIntoView({ block: "nearest" });
    }
  } catch (error) {
    pending = false;
    refresh();
    setChip(
      elements.saveState,
      saveErrorMessage(
        error,
        "Could not save your cities. The previous list is still in place."
      ),
      "error"
    );
    const item = rowFor(zone);
    const button = item ? item.querySelector('[data-action="reference"]') : null;
    (button || elements.add).focus();
  }
}

async function setFormat(format) {
  if (formatPending || !state.ready || state.format === format) {
    elements.format.checked = state.format === "24h";
    return;
  }

  const previous = state.format;
  state.format = format;
  formatPending = true;
  refresh();

  const includeCities = state.citiesUnpersisted;
  const changes = includeCities
    ? { cities: state.cities.slice(), format }
    : { format };

  try {
    const data = await saveSettings(changes);
    if (includeCities) {
      applySettings(state, data);
      state.citiesUnpersisted = false;
      clearAfterSave();
    } else {
      state.format = data.format === "12h" ? "12h" : "24h";
      clearAfterSave();
    }
    formatPending = false;
    refresh();
    setChip(elements.saveState, "Saved.", "saved");
  } catch (error) {
    state.format = previous;
    formatPending = false;
    refresh();
    setChip(
      elements.saveState,
      saveErrorMessage(
        error,
        "Could not save the time format. The previous setting is still in place."
      ),
      "error"
    );
  }
  elements.format.focus();
}

async function runSeed(previousWarnings = [], showSaved = false) {
  const detection = detectZone();
  const format = detectFormat();
  state.detectionWarning = !detection.detected;
  state.cities = [detection.zone];
  state.format = format;
  state.warnings = [];
  state.ready = true;

  try {
    const data = await saveSettings({ cities: state.cities, format });
    applySettings(state, data);
    state.citiesUnpersisted = false;
    state.firstVisitHint = true;
    setChip(
      elements.saveState,
      showSaved ? "Saved." : "",
      showSaved ? "saved" : ""
    );
  } catch (error) {
    state.cities = [detection.zone];
    state.format = format;
    state.citiesUnpersisted = true;
    state.firstVisitHint = true;
    state.warnings = previousWarnings;
    setChip(
      elements.saveState,
      saveErrorMessage(
        error,
        "Could not save your time zone. It will not be remembered."
      ),
      "error"
    );
  }

  setMeetingFromNow();
}

async function load(retry = false) {
  stopTicking();
  clearTimeout(announceTimer);
  pending = false;
  formatPending = false;
  state.ready = false;
  loaded = false;
  state.citiesUnpersisted = false;
  state.detectionWarning = false;
  state.meetingInstant = null;
  state.timelineDate = null;
  state.dateValue = "";
  state.timeValue = "";
  state.gap = false;
  state.fold = false;
  state.requestedWall = null;
  state.resolvedWall = null;
  state.firstVisitHint = false;
  renderLoading(elements);

  try {
    const data = await loadSettings();
    state.warnings = Array.isArray(data.warnings) ? data.warnings : [];
    applySettings(state, data);

    if (state.cities.length === 0) {
      pending = true;
      await runSeed(state.warnings.slice(), false);
      pending = false;
    }

    state.ready = true;
    loaded = true;
    if (state.cities.length > 0 && state.meetingInstant === null) {
      setMeetingFromNow();
    }
    refresh();
    startTicking();
    if (retry) {
      elements.add.focus();
    }
  } catch (error) {
    loaded = false;
    state.ready = false;
    renderLoadError(elements);
  }
}

elements.date.addEventListener("input", () => {
  applyInputs();
  refresh();
  scheduleAnnouncement();
});

elements.time.addEventListener("input", () => {
  applyInputs();
  refresh();
  scheduleAnnouncement();
});

elements.now.addEventListener("click", () => {
  if (!state.ready || state.cities.length === 0) {
    return;
  }
  setMeetingFromNow();
  refresh();
  scheduleAnnouncement();
});

elements.add.addEventListener("change", () => {
  const zone = elements.add.value;
  elements.add.value = "";
  addCity(zone);
});

elements.format.addEventListener("change", () => {
  setFormat(elements.format.checked ? "24h" : "12h");
});

elements.retry.addEventListener("click", () => {
  load(true);
});

elements.useMyZone.addEventListener("click", async () => {
  if (pending || !state.ready) {
    return;
  }
  pending = true;
  setChip(elements.saveState, "Saving…", "saving");
  refresh();
  await runSeed(state.warnings.slice(), true);
  pending = false;
  refresh();
  elements.add.focus();
});

document.addEventListener("visibilitychange", () => {
  if (document.visibilityState === "hidden") {
    stopTicking();
    return;
  }
  if (loaded && state.ready) {
    renderTick(elements, state, Date.now());
    startTicking();
  }
});

load();
