import { request } from "../../api.js";
import { MAX_CITIES, cityLabel } from "./time.js";

export const SETTINGS_URL = "/apps/timezone/api/settings";

export function createState() {
  return {
    ready: false,
    cities: [],
    format: "24h",
    warnings: [],
    detectionWarning: false,
    firstVisitHint: false,
    citiesUnpersisted: false,
    meetingInstant: null,
    timelineDate: null,
    gap: false,
    fold: false,
    requestedWall: null,
    resolvedWall: null,
    dateValue: "",
    timeValue: "",
  };
}

export function loadSettings() {
  return request("GET", SETTINGS_URL);
}

export function saveSettings(changes) {
  return request("PUT", SETTINGS_URL, changes);
}

export function referenceZone(state) {
  return state.cities.length ? state.cities[0] : null;
}

export function referenceCity(state) {
  const zone = referenceZone(state);
  return zone ? cityLabel(zone) : "—";
}

export function applySettings(state, data) {
  state.cities = Array.isArray(data.cities) ? data.cities.slice() : [];
  state.format = data.format === "12h" ? "12h" : "24h";
}

export function warningMessages(warnings) {
  const messages = [];
  for (const warning of warnings || []) {
    if (warning.code === "invalid_zone") {
      messages.push(
        `Removed ${warning.zone}: this time zone is not available on the server.`
      );
    } else if (warning.code === "over_limit") {
      messages.push(`Only the first ${MAX_CITIES} cities are shown.`);
    }
  }
  return messages;
}

export function cityCount(count) {
  if (count === 0) {
    return "0 cities";
  }
  return count === 1 ? "1 city" : `${count} cities`;
}
