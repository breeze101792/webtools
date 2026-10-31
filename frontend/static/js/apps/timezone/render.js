import {
  MAX_CITIES,
  badgeFor,
  buildTimeline,
  cityLabel,
  classifyWall,
  dayDifference,
  formatClock,
  formatCompact,
  formatDate,
  formatDayDifference,
  formatHours,
  formatRelativeOffset,
  formatTime,
  formatUtcOffset,
  isZoneAvailable,
  offsetMinutes,
  relativeOffsetMinutes,
  selectedColumnIndex,
  wallClock,
} from "./time.js";
import {
  cityCount,
  referenceCity,
  referenceZone,
  warningMessages,
} from "./state.js";

function paragraph(className, text) {
  const element = document.createElement("p");
  element.className = className;
  element.textContent = text;
  return element;
}

function setHidden(element, hidden) {
  element.hidden = Boolean(hidden);
}

function setSummaryClock(elements, state, now) {
  const zone = referenceZone(state);
  const line = elements.clock.parentElement;
  if (!zone || !isZoneAvailable(zone)) {
    elements.clock.textContent = "";
    elements.today.textContent = "";
    elements.offset.textContent = "";
    setHidden(line, true);
    return;
  }
  setHidden(line, false);
  const wall = wallClock(zone, now);
  elements.clock.textContent = formatClock(wall, state.format);
  elements.today.textContent = formatDate(wall);
  elements.offset.textContent = formatUtcOffset(offsetMinutes(zone, now));
}

export function renderLoading(elements) {
  elements.content.setAttribute("aria-busy", "true");
  setHidden(elements.loading, false);
  setHidden(elements.loadError, true);
  setHidden(elements.ready, true);
  elements.reference.textContent = "Reference: —";
  elements.count.textContent = "0 cities";
  setHidden(elements.clock.parentElement, false);
  elements.clock.textContent = "--:--:--";
  elements.today.textContent = "—";
  elements.offset.textContent = "—";
  elements.format.checked = false;
  elements.format.disabled = true;
  setChip(elements.saveState, "");
  setHidden(elements.cities, false);
  elements.cities.replaceChildren();
}

export function renderLoadError(elements) {
  elements.content.setAttribute("aria-busy", "false");
  setHidden(elements.loading, true);
  setHidden(elements.loadError, false);
  setHidden(elements.ready, true);
  elements.reference.textContent = "Reference: —";
  elements.count.textContent = "0 cities";
  setHidden(elements.clock.parentElement, true);
  elements.clock.textContent = "";
  elements.today.textContent = "";
  elements.offset.textContent = "";
  elements.format.checked = false;
  elements.format.disabled = true;
  elements.cities.replaceChildren();
  elements.timeline.replaceChildren();
  setChip(elements.saveState, "");
}

export function renderReady(elements) {
  elements.content.setAttribute("aria-busy", "false");
  setHidden(elements.loading, true);
  setHidden(elements.loadError, true);
  setHidden(elements.ready, false);
}

export function renderSummary(elements, state, now) {
  const zone = referenceZone(state);
  elements.reference.textContent = zone
    ? `Reference: ${referenceCity(state)}`
    : "Reference: —";
  elements.count.textContent = cityCount(state.cities.length);
  elements.format.checked = state.format === "24h";
  elements.format.disabled = !state.ready;
  setSummaryClock(elements, state, now);
}

let lastWarningSignature = null;

export function renderWarnings(elements, state) {
  const messages = warningMessages(state.warnings);
  if (state.detectionWarning) {
    messages.push(
      "Could not detect your time zone. UTC is the reference — add your city below."
    );
  }
  const signature = messages.join("\n");
  if (signature === lastWarningSignature) {
    return;
  }
  lastWarningSignature = signature;
  elements.warning.replaceChildren();
  if (messages.length === 0) {
    setHidden(elements.warning, true);
    return;
  }
  for (const message of messages) {
    elements.warning.append(paragraph("tz-warning-line", message));
  }
  setHidden(elements.warning, false);
}

export function renderHints(elements, state) {
  setHidden(elements.limit, state.cities.length < MAX_CITIES);
  setHidden(
    elements.firstHint,
    !(state.firstVisitHint && state.cities.length === 1)
  );
  setHidden(
    elements.oneHint,
    state.cities.length !== 1 || state.firstVisitHint
  );
  const empty = state.ready && state.cities.length === 0;
  setHidden(elements.empty, !empty);
  setHidden(elements.cities, empty);
}

export function renderAddSelect(elements, state) {
  const chosen = new Set(state.cities);
  for (const option of elements.add.options) {
    if (option.value === "") {
      continue;
    }
    option.disabled = chosen.has(option.value);
  }
  const hasOptions = elements.add.options.length > 1;
  elements.add.disabled =
    !state.ready || !hasOptions || state.cities.length >= MAX_CITIES;
  if (state.cities.length >= MAX_CITIES) {
    elements.add.setAttribute("aria-describedby", "tz-limit");
  } else {
    elements.add.removeAttribute("aria-describedby");
  }
  elements.add.value = "";
}

function makeNowBlock(zone, state, now, referenceOffset, reference) {
  const block = document.createElement("div");
  block.className = "tz-city-block tz-city-now";
  block.append(paragraph("tz-block-label", "Now"));

  const wall = wallClock(zone, now);
  const time = paragraph("tz-city-time", formatClock(wall, state.format));
  time.dataset.role = "now-time";
  const date = paragraph("tz-city-date", formatDate(wall));
  date.dataset.role = "now-date";

  const offset = offsetMinutes(zone, now);
  let detail = formatUtcOffset(offset);
  if (reference) {
    detail += " · Reference";
  } else if (referenceOffset !== null) {
    detail += ` · ${formatRelativeOffset(
      relativeOffsetMinutes(offset, referenceOffset)
    )}`;
  }
  const meta = paragraph("tz-city-meta", detail);
  meta.dataset.role = "now-meta";

  block.append(time, date, meta);
  return block;
}

function makeMeetingBlock(zone, state, referenceMeetingWall) {
  const block = document.createElement("div");
  block.className = "tz-city-block tz-city-meeting";
  block.append(paragraph("tz-block-label", "At meeting"));

  if (state.meetingInstant === null) {
    block.append(
      paragraph("tz-city-time", "—"),
      paragraph("tz-city-date", "—")
    );
    return block;
  }

  const wall = wallClock(zone, state.meetingInstant);
  block.append(
    paragraph("tz-city-time", formatTime(wall, state.format)),
    paragraph("tz-city-date", formatDate(wall))
  );

  const meta = document.createElement("p");
  meta.className = "tz-city-meta";
  const badge = badgeFor(wall);
  const badgeElement = document.createElement("span");
  badgeElement.className = `tz-badge tz-badge--${badge.className}`;
  badgeElement.textContent = badge.text;
  meta.append(badgeElement);

  if (referenceMeetingWall) {
    const difference = dayDifference(wall, referenceMeetingWall);
    if (difference) {
      const day = document.createElement("span");
      day.className = "tz-day-diff";
      day.textContent = formatDayDifference(difference);
      meta.append(" ", day);
    }
  }

  block.append(meta);
  return block;
}

function actionButton(label, accessibleName, action, handler) {
  const button = document.createElement("button");
  button.type = "button";
  button.className = "ghost";
  button.dataset.action = action;
  button.textContent = label;
  button.setAttribute("aria-label", accessibleName);
  button.addEventListener("click", handler);
  return button;
}

export function renderCities(elements, state, now, handlers) {
  const list = elements.cities;
  list.replaceChildren();

  const zoneReference = referenceZone(state);
  const referenceAvailable = Boolean(
    zoneReference && isZoneAvailable(zoneReference)
  );
  const referenceOffset = referenceAvailable
    ? offsetMinutes(zoneReference, now)
    : null;
  const referenceMeetingWall =
    referenceAvailable && state.meetingInstant !== null
      ? wallClock(zoneReference, state.meetingInstant)
      : null;

  state.cities.forEach((zone, index) => {
    const item = document.createElement("li");
    item.className = "tz-city";
    item.dataset.zone = zone;
    item.tabIndex = -1;
    const isReference = index === 0;
    if (isReference) {
      item.classList.add("tz-city--reference");
    }

    const identity = document.createElement("div");
    identity.className = "tz-city-identity";
    const name = document.createElement("h3");
    name.className = "tz-city-name";
    name.textContent = cityLabel(zone);
    const code = document.createElement("code");
    code.className = "tz-city-zone";
    code.textContent = zone;
    identity.append(name, code);
    item.append(identity);

    const available = isZoneAvailable(zone);
    if (available) {
      item.append(makeNowBlock(zone, state, now, referenceOffset, isReference));
      item.append(makeMeetingBlock(zone, state, referenceMeetingWall));
    } else {
      const unavailable = document.createElement("div");
      unavailable.className = "tz-city-block tz-city-unavailable";
      unavailable.append(
        paragraph("tz-city-time tz-unavailable", "Not available in this browser")
      );
      item.append(unavailable);
    }

    const actions = document.createElement("div");
    actions.className = "tz-city-actions";
    if (!isReference && available) {
      actions.append(
        actionButton(
          "Set as reference",
          `Set ${cityLabel(zone)} as the reference`,
          "reference",
          () => handlers.setReference(zone)
        )
      );
    }
    const remove = actionButton(
      "Remove",
      `Remove ${cityLabel(zone)}`,
      "remove",
      () => handlers.removeCity(zone)
    );
    remove.classList.add("tz-danger");
    actions.append(remove);
    item.append(actions);

    list.append(item);
  });
}

function meetingSentence(state) {
  const zone = referenceZone(state);
  if (!zone || state.meetingInstant === null) {
    return "";
  }
  const wall = wallClock(zone, state.meetingInstant);
  return `Meeting: ${formatDate(wall)}, ${formatTime(wall, state.format)} in ${referenceCity(state)}.`;
}

export function meetingAnnouncement(state) {
  return meetingSentence(state);
}

export function renderMeeting(elements, state) {
  const zone = referenceZone(state);
  const city = referenceCity(state);
  const referenceAvailable = Boolean(zone && isZoneAvailable(zone));
  const disabled =
    !state.ready || state.cities.length === 0 || !referenceAvailable;

  elements.dateLabel.textContent = `Date in ${city}`;
  elements.timeLabel.textContent = `Time in ${city}`;
  elements.date.disabled = disabled;
  elements.time.disabled = disabled;
  elements.now.disabled = disabled;

  if (elements.date.value !== state.dateValue) {
    elements.date.value = state.dateValue;
  }
  if (elements.time.value !== state.timeValue) {
    elements.time.value = state.timeValue;
  }

  const hasCities = state.cities.length > 0;
  if (!hasCities) {
    setHidden(elements.meetingSummary, true);
    setHidden(elements.workingCount, true);
    setHidden(elements.notice, true);
    return;
  }

  if (!referenceAvailable) {
    setHidden(elements.meetingSummary, true);
    setHidden(elements.workingCount, true);
    setHidden(elements.notice, true);
    return;
  }

  if (state.meetingInstant === null) {
    elements.meetingSummary.textContent = "Choose a date and time to compare.";
    setHidden(elements.meetingSummary, false);
    setHidden(elements.workingCount, true);
    setHidden(elements.notice, true);
    return;
  }

  elements.meetingSummary.textContent = meetingSentence(state);
  setHidden(elements.meetingSummary, false);

  const available = state.cities.filter(isZoneAvailable);
  const working = available.filter((cityZone) => {
    const wall = wallClock(cityZone, state.meetingInstant);
    const info = classifyWall(wall);
    return info.working;
  }).length;

  const total = available.length;
  const unsupported = state.cities.length - total;
  let countText;
  if (working === 0) {
    countText = "No cities are in working hours.";
  } else {
    countText = `Working hours in ${working} of ${total} ${
      total === 1 ? "city" : "cities"
    }.`;
  }
  if (unsupported === 1) {
    countText += " 1 city is not available in this browser.";
  } else if (unsupported > 1) {
    countText += ` ${unsupported} cities are not available in this browser.`;
  }
  elements.workingCount.textContent = countText;
  setHidden(elements.workingCount, false);

  let notice = "";
  if (state.gap) {
    notice = `${formatTime(
      state.requestedWall,
      state.format
    )} does not exist in ${city} on ${formatDate(
      state.requestedWall
    )} because the clock changes. Using ${formatTime(
      state.resolvedWall,
      state.format
    )}.`;
  } else if (state.fold) {
    notice = `${formatTime(
      state.requestedWall,
      state.format
    )} occurs twice in ${city} on ${formatDate(
      state.requestedWall
    )} because the clock changes. Using the first occurrence.`;
  }
  if (elements.notice.textContent !== notice) {
    elements.notice.textContent = notice;
  }
  setHidden(elements.notice, notice === "");
}

function makeCell(zone, instant, referenceWall, state, selected) {
  const cell = document.createElement("td");
  const wall = wallClock(zone, instant);
  const info = classifyWall(wall);
  cell.className = `tz-cell tz-cell--${info.className}`;
  if (info.weekend) {
    cell.classList.add("tz-cell--weekend");
  }
  if (selected) {
    cell.classList.add("tz-cell--selected");
  }

  const visible = document.createTextNode(formatCompact(wall, state.format));
  cell.append(visible);

  const difference = dayDifference(wall, referenceWall);
  if (difference) {
    const marker = document.createElement("span");
    marker.className = "tz-daymark";
    marker.textContent = difference > 0 ? `+${difference}` : `${difference}`;
    cell.append(marker);
  }

  const suffix = document.createElement("span");
  suffix.className = "sr-only";
  let copy = `, ${info.phrase}`;
  if (difference > 0) {
    copy += ", next day";
  } else if (difference < 0) {
    copy += ", previous day";
  }
  suffix.textContent = copy;
  cell.append(suffix);
  return cell;
}

export function renderTimeline(elements, state) {
  const zone = referenceZone(state);
  const referenceAvailable = Boolean(zone && isZoneAvailable(zone));
  const hasCities =
    state.cities.length > 0 && zone !== null && referenceAvailable;
  setHidden(elements.timelineSection, !hasCities);
  setHidden(elements.legend, !hasCities);
  setHidden(elements.overlapHint, state.cities.length !== 1);

  if (!hasCities || !state.timelineDate) {
    elements.timeline.replaceChildren();
    setHidden(elements.dstNote, true);
    return;
  }

  const timeline = buildTimeline(zone, state.timelineDate);
  const selected =
    state.meetingInstant === null
      ? -1
      : selectedColumnIndex(state.meetingInstant, timeline.start);

  const rowWalls = timeline.columns.map((instant) => wallClock(zone, instant));

  const caption = document.createElement("caption");
  caption.className = "sr-only";
  caption.textContent = `Local hours on ${formatDate(
    rowWalls[0]
  )}, starting at 00:00 in ${referenceCity(state)}.`;

  const head = document.createElement("thead");
  const headRow = document.createElement("tr");
  const corner = document.createElement("th");
  corner.className = "tz-corner";
  corner.scope = "col";
  const cornerLabel = document.createElement("span");
  cornerLabel.className = "sr-only";
  cornerLabel.textContent = "City";
  corner.append(cornerLabel);
  headRow.append(corner);

  rowWalls.forEach((wall, index) => {
    const cell = document.createElement("th");
    cell.className = "tz-hour";
    cell.scope = "col";
    cell.textContent = formatCompact(wall, state.format);
    if (index === selected) {
      cell.classList.add("tz-hour--selected");
      cell.setAttribute("aria-current", "time");
      const marker = document.createElement("span");
      marker.className = "tz-hour-mark";
      marker.setAttribute("aria-hidden", "true");
      marker.textContent = "•";
      cell.append(marker);
    }
    headRow.append(cell);
  });
  head.append(headRow);

  const body = document.createElement("tbody");
  for (const cityZone of state.cities) {
    const row = document.createElement("tr");
    const rowHead = document.createElement("th");
    rowHead.className = "tz-row-head";
    rowHead.scope = "row";
    rowHead.textContent = cityLabel(cityZone);
    row.append(rowHead);

    if (!isZoneAvailable(cityZone)) {
      for (let index = 0; index < timeline.columns.length; index += 1) {
        const cell = document.createElement("td");
        cell.className = "tz-cell tz-cell--unavailable";
        cell.textContent = "—";
        row.append(cell);
      }
    } else {
      timeline.columns.forEach((instant, index) => {
        row.append(
          makeCell(
            cityZone,
            instant,
            rowWalls[index],
            state,
            index === selected
          )
        );
      });
    }
    body.append(row);
  }

  elements.timeline.replaceChildren(caption, head, body);
  elements.timelineScroll.setAttribute(
    "aria-label",
    `Timeline for ${formatDate(rowWalls[0])}`
  );

  if (timeline.dayLengthHours !== 24) {
    elements.dstNote.textContent = `This day is ${formatHours(
      timeline.dayLengthHours
    )} hours long in ${referenceCity(
      state
    )} because of a clock change. The timeline shows the 24 hours from 00:00.`;
    setHidden(elements.dstNote, false);
  } else {
    setHidden(elements.dstNote, true);
  }
}

export function renderAll(elements, state, now, handlers) {
  renderReady(elements);
  renderSummary(elements, state, now);
  renderWarnings(elements, state);
  renderHints(elements, state);
  renderAddSelect(elements, state);
  renderCities(elements, state, now, handlers);
  renderMeeting(elements, state);
  renderTimeline(elements, state);
}

export function renderTick(elements, state, now) {
  const zone = referenceZone(state);
  if (!state.ready || !zone) {
    return;
  }
  const referenceAvailable = isZoneAvailable(zone);
  if (referenceAvailable) {
    setSummaryClock(elements, state, now);
  }
  elements.count.textContent = cityCount(state.cities.length);
  const referenceOffset = referenceAvailable ? offsetMinutes(zone, now) : null;

  for (const item of elements.cities.children) {
    const cityZone = item.dataset.zone;
    if (!isZoneAvailable(cityZone)) {
      continue;
    }
    const wall = wallClock(cityZone, now);
    const time = item.querySelector('[data-role="now-time"]');
    const date = item.querySelector('[data-role="now-date"]');
    const meta = item.querySelector('[data-role="now-meta"]');
    if (!time || !date || !meta) {
      continue;
    }
    time.textContent = formatClock(wall, state.format);
    date.textContent = formatDate(wall);
    const offset = offsetMinutes(cityZone, now);
    let detail = formatUtcOffset(offset);
    if (cityZone === zone) {
      detail += " · Reference";
    } else if (referenceOffset !== null) {
      detail += ` · ${formatRelativeOffset(
        relativeOffsetMinutes(offset, referenceOffset)
      )}`;
    }
    meta.textContent = detail;
  }
}

export function setChip(element, text, tone) {
  element.textContent = text;
  if (tone) {
    element.dataset.state = tone;
  } else {
    delete element.dataset.state;
  }
}

export function setPendingLock(elements, pending) {
  for (const item of elements.cities.children) {
    for (const control of item.querySelectorAll("button")) {
      control.disabled = pending;
    }
  }
  if (pending) {
    elements.add.disabled = true;
  }
}
