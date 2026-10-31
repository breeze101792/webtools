import { request } from "../api.js";
import { setStatus } from "../shell.js";
import {
  MAX_GROUPS,
  MAX_GROUP_NAME_LEN,
  addGroup,
  clone,
  deleteGroup,
  equals,
  groupNameError,
  lowestFreeGroupName,
  mintGroupId,
  moveGroup,
  moveSelection,
  moveWithin,
  renameGroup,
  slugOrder,
} from "../home/layout.js";

const ENDPOINT = "/api/settings/portal";
const APPS_ENDPOINT = "/api/apps";
const SAVE_ERROR_MESSAGE = "Could not save. Your change was undone.";
const SAVED_ANNOUNCEMENT = "All changes saved.";
const SVG_NS = "http://www.w3.org/2000/svg";
const APP_ICON_SIZE = 20;
const SKELETON_ROWS = 5;
const UNGROUPED_NAME = "Ungrouped";
const APP_ROW_CLASS = "app-row";
const APP_SELECT = "[data-app-select]";
const APP_MOVE_UP = "up";
const APP_MOVE_DOWN = "down";
const STATE_LOADING = "loading";
const STATE_ERROR = "error";
const STATE_READY = "ready";
const CHIP_TEXT = {
  saved: "All changes saved",
  saving: "Saving…",
  error: "Could not save — change undone.",
};

const container = document.getElementById("apps-groups-body");
const chip = document.getElementById("layout-save");
const announcer = document.getElementById("layout-announcer");

const state = {
  confirmed: { groups: [], ungrouped: [] },
  layout: { groups: [], ungrouped: [] },
  catalog: new Map(),
  loading: true,
  loadError: false,
  renaming: null,
  locked: false,
  phase: STATE_LOADING,
};

let inFlight = false;
let pending = null;
let announceSuccess = false;
let lastAction = null;

function notify() {
  callbacks.onBusyChange();
}

function svgIcon(kind) {
  const svg = document.createElementNS(SVG_NS, "svg");
  svg.setAttribute("aria-hidden", "true");
  svg.setAttribute("focusable", "false");
  if (kind === "folder" || kind === "alert") {
    svg.setAttribute("viewBox", "0 0 24 24");
    if (kind === "folder") {
      const path = document.createElementNS(SVG_NS, "path");
      path.setAttribute(
        "d",
        "M3 7a2 2 0 012-2h4l2 2h8a2 2 0 012 2v9a2 2 0 01-2 2H5a2 2 0 01-2-2z"
      );
      svg.append(path);
    } else {
      const circle = document.createElementNS(SVG_NS, "circle");
      circle.setAttribute("cx", "12");
      circle.setAttribute("cy", "12");
      circle.setAttribute("r", "9");
      const path = document.createElementNS(SVG_NS, "path");
      path.setAttribute("d", "M12 7.5v5.5M12 16.5v.5");
      svg.append(circle, path);
    }
    return svg;
  }
  svg.setAttribute("viewBox", "0 0 16 16");
  const path = document.createElementNS(SVG_NS, "path");
  path.setAttribute("d", kind === "up" ? "M4 10l4-4 4 4" : "M4 6l4 4 4-4");
  svg.append(path);
  return svg;
}

function appCountText(count) {
  return count === 1 ? "1 app" : `${count} apps`;
}

function setChip(name) {
  if (!chip) {
    return;
  }
  chip.dataset.state = name;
  chip.textContent = CHIP_TEXT[name];
  if (name === "saving" && announcer) {
    announcer.textContent = "";
  }
}

function setPhase(phase) {
  state.phase = phase;
  if (chip) {
    chip.hidden = phase !== STATE_READY;
  }
}

function announceSaved() {
  if (announcer) {
    announcer.textContent = SAVED_ANNOUNCEMENT;
  }
}

function appEntry(slug) {
  return state.catalog.get(slug) || {
    slug,
    name: slug,
    description: "",
    url: "",
    icon_url: "",
  };
}

function currentGroupName(slug, fallback) {
  for (const group of state.layout.groups) {
    if (group.apps.includes(slug)) {
      return group.name;
    }
  }
  return fallback;
}

function currentGroupId(slug) {
  for (const group of state.layout.groups) {
    if (group.apps.includes(slug)) {
      return group.id;
    }
  }
  return null;
}

function buildLoading() {
  const panel = document.createElement("div");
  panel.className = "settings-panel settings-loading";
  panel.setAttribute("aria-busy", "true");
  panel.hidden = false;
  for (let index = 0; index < SKELETON_ROWS; index += 1) {
    const row = document.createElement("div");
    row.className = "skeleton-row";
    panel.append(row);
  }
  const status = document.createElement("p");
  status.className = "sr-only";
  status.setAttribute("role", "status");
  status.textContent = "Loading apps and groups…";
  panel.append(status);
  return panel;
}

function buildLoadError() {
  const panel = document.createElement("div");
  panel.className = "settings-panel settings-load-error";
  panel.setAttribute("role", "alert");

  const icon = svgIcon("alert");
  icon.classList.add("settings-empty-icon");

  const title = document.createElement("p");
  title.className = "settings-empty-title";
  title.textContent = "Could not load apps and groups.";

  const sentence = document.createElement("p");
  sentence.className = "settings-empty-text";
  sentence.textContent = "The portal did not return its app list or layout.";

  const retry = document.createElement("button");
  retry.type = "button";
  retry.id = "apps-groups-retry";
  retry.textContent = "Retry";

  panel.append(icon, title, sentence, retry);
  return panel;
}

function buildGroupsEmpty() {
  const empty = document.createElement("div");
  empty.className = "settings-empty";
  empty.id = "groups-empty";

  const icon = svgIcon("folder");
  icon.classList.add("settings-empty-icon");

  const title = document.createElement("p");
  title.className = "settings-empty-title";
  title.textContent = "No groups yet";

  const sentence = document.createElement("p");
  sentence.className = "settings-empty-text";
  sentence.textContent = "Apps appear in one grid on Home until you create a group.";

  const create = document.createElement("button");
  create.type = "button";
  create.className = "primary";
  create.id = "create-group";
  create.setAttribute("data-create", "");
  create.textContent = "Create a group";

  empty.append(icon, title, sentence, create);
  return empty;
}

function buildAppsEmpty() {
  const empty = document.createElement("div");
  empty.className = "settings-empty";
  empty.id = "apps-empty";

  const title = document.createElement("p");
  title.className = "settings-empty-title";
  title.textContent = "No apps are registered.";

  const sentence = document.createElement("p");
  sentence.className = "settings-empty-text";
  sentence.textContent = "Add an app to the portal registry to see it here.";

  empty.append(title, sentence);
  return empty;
}

function buildAppSelect(slug, currentGroupId) {
  const name = appEntry(slug).name;
  const select = document.createElement("select");
  select.className = "app-row-select";
  select.setAttribute("data-app-select", "");
  select.setAttribute("aria-label", `Group for ${name}`);

  const ungrouped = document.createElement("option");
  ungrouped.value = "";
  ungrouped.textContent = UNGROUPED_NAME;
  select.append(ungrouped);

  for (const group of state.layout.groups) {
    const option = document.createElement("option");
    option.value = group.id;
    option.textContent = group.name;
    select.append(option);
  }

  select.value = currentGroupId === null ? "" : currentGroupId;
  select.disabled = state.layout.groups.length === 0;
  return select;
}

function buildAppRow(slug, sectionApps, groupId, sectionName) {
  const entry = appEntry(slug);
  const index = sectionApps.indexOf(slug);

  const row = document.createElement("li");
  row.className = APP_ROW_CLASS;
  row.dataset.slug = slug;

  const main = document.createElement("div");
  main.className = "app-row-main";

  const icon = document.createElement("img");
  icon.className = "app-icon";
  icon.src = entry.icon_url || "";
  icon.alt = "";
  icon.width = APP_ICON_SIZE;
  icon.height = APP_ICON_SIZE;

  const text = document.createElement("span");
  text.className = "app-row-text";

  const name = document.createElement("span");
  name.className = "app-row-name";
  name.textContent = entry.name;

  const meta = document.createElement("span");
  meta.className = "app-row-meta";

  const group = document.createElement("span");
  group.className = "app-row-group";
  group.textContent = currentGroupName(slug, sectionName);
  meta.append(group);

  if (entry.description) {
    const dot = document.createElement("span");
    dot.className = "app-row-dot";
    dot.setAttribute("aria-hidden", "true");
    dot.textContent = "·";

    const description = document.createElement("span");
    description.className = "app-row-desc";
    description.textContent = entry.description;
    meta.append(dot, description);
  }

  text.append(name, meta);
  main.append(icon, text);

  const actions = document.createElement("div");
  actions.className = "app-row-actions";

  const up = document.createElement("button");
  up.type = "button";
  up.className = "icon-button";
  up.setAttribute("data-app-move", APP_MOVE_UP);
  up.setAttribute("aria-label", `Move ${entry.name} up`);
  up.disabled = index <= 0;
  up.append(svgIcon(APP_MOVE_UP));

  const down = document.createElement("button");
  down.type = "button";
  down.className = "icon-button";
  down.setAttribute("data-app-move", APP_MOVE_DOWN);
  down.setAttribute("aria-label", `Move ${entry.name} down`);
  down.disabled = index === -1 || index >= sectionApps.length - 1;
  down.append(svgIcon(APP_MOVE_DOWN));

  actions.append(up, down, buildAppSelect(slug, groupId));
  row.append(main, actions);
  return row;
}

function buildAppsSection(groupId, name, slugs) {
  const section = document.createElement("section");
  section.className = "apps-group";
  const titleId =
    groupId === null
      ? "apps-ungrouped-heading"
      : `apps-group-${groupId}-heading`;
  section.setAttribute("aria-labelledby", titleId);
  if (groupId === null) {
    section.setAttribute("data-ungrouped", "");
  } else {
    section.dataset.groupId = groupId;
  }

  const head = document.createElement("div");
  head.className = "apps-group-head";

  const title = document.createElement("h4");
  title.className = "app-group-title";
  title.id = titleId;
  title.textContent = name;

  const count = document.createElement("span");
  count.className = "app-group-count";
  count.textContent = String(slugs.length);

  head.append(title, count);

  const list = document.createElement("ul");
  list.className = "apps-list";
  for (const slug of slugs) {
    list.append(buildAppRow(slug, slugs, groupId, name));
  }

  section.append(head, list);
  return section;
}

function buildAppsBody() {
  const body = document.createElement("div");
  body.id = "apps-body";

  if (state.catalog.size === 0) {
    body.append(buildAppsEmpty());
    return body;
  }

  for (const group of state.layout.groups) {
    body.append(buildAppsSection(group.id, group.name, group.apps));
  }
  body.append(buildAppsSection(null, UNGROUPED_NAME, state.layout.ungrouped));
  return body;
}

function buildAppsPanel() {
  const panel = document.createElement("section");
  panel.className = "settings-panel";
  panel.id = "apps-panel";
  panel.setAttribute("aria-labelledby", "apps-heading");

  const head = document.createElement("div");
  head.className = "panel-head";

  const title = document.createElement("h3");
  title.className = "panel-title";
  title.id = "apps-heading";
  title.textContent = "Apps";

  head.append(title);
  panel.append(head, buildAppsBody());
  return panel;
}

function buildGroupRow(group, index) {
  const row = document.createElement("li");
  row.className = "group-row";
  row.dataset.groupId = group.id;

  const main = document.createElement("div");
  main.className = "group-row-main";

  const name = document.createElement("span");
  name.className = "group-row-name";
  name.textContent = group.name;

  const count = document.createElement("span");
  count.className = "group-row-count";
  count.textContent = appCountText(group.apps.length);

  main.append(name, count);

  const actions = document.createElement("div");
  actions.className = "group-row-actions";

  const up = document.createElement("button");
  up.type = "button";
  up.className = "icon-button";
  up.setAttribute("data-move", "up");
  up.setAttribute("aria-label", `Move group ${group.name} up`);
  up.disabled = index === 0;
  up.append(svgIcon("up"));

  const down = document.createElement("button");
  down.type = "button";
  down.className = "icon-button";
  down.setAttribute("data-move", "down");
  down.setAttribute("aria-label", `Move group ${group.name} down`);
  down.disabled = index === state.layout.groups.length - 1;
  down.append(svgIcon("down"));

  const rename = document.createElement("button");
  rename.type = "button";
  rename.className = "row-action";
  rename.setAttribute("data-rename", "");
  rename.setAttribute("aria-label", `Rename group ${group.name}`);
  rename.textContent = "Rename";

  const remove = document.createElement("button");
  remove.type = "button";
  remove.className = "row-action danger-text";
  remove.setAttribute("data-delete", "");
  remove.setAttribute("aria-label", `Delete group ${group.name}`);
  remove.textContent = "Delete";

  actions.append(up, down, rename, remove);

  const error = document.createElement("p");
  error.className = "group-row-error";
  error.id = `err-${group.id}`;
  error.setAttribute("role", "alert");
  error.hidden = true;

  row.append(main, actions, error);
  return row;
}

function buildGroupsBody() {
  const body = document.createElement("div");
  body.id = "groups-body";

  if (state.layout.groups.length === 0) {
    body.append(buildGroupsEmpty());
    return body;
  }

  const list = document.createElement("ol");
  list.className = "groups-list";
  list.id = "groups-list";
  list.setAttribute("role", "list");
  state.layout.groups.forEach((group, index) => {
    list.append(buildGroupRow(group, index));
  });
  body.append(list);

  if (state.layout.groups.length >= MAX_GROUPS) {
    const limit = document.createElement("p");
    limit.className = "panel-limit";
    limit.id = "groups-limit";
    limit.textContent =
      `You've reached the ${MAX_GROUPS}-group limit. ` +
      "Delete a group to add another.";
    body.append(limit);
  }

  return body;
}

function buildGroupsPanel() {
  const panel = document.createElement("section");
  panel.className = "settings-panel";
  panel.id = "groups-panel";
  panel.setAttribute("aria-labelledby", "groups-heading");

  const head = document.createElement("div");
  head.className = "panel-head";

  const title = document.createElement("h3");
  title.className = "panel-title";
  title.id = "groups-heading";
  title.textContent = "Groups";

  const count = document.createElement("span");
  count.className = "panel-count";
  count.id = "groups-count";
  count.textContent = `${state.layout.groups.length} of ${MAX_GROUPS}`;

  const grow = document.createElement("span");
  grow.className = "grow";

  head.append(title, count, grow);

  if (state.layout.groups.length > 0) {
    const create = document.createElement("button");
    create.type = "button";
    create.className = "primary";
    create.id = "new-group";
    create.textContent = "New group";
    if (state.layout.groups.length >= MAX_GROUPS) {
      create.disabled = true;
      create.setAttribute("aria-describedby", "groups-limit");
    }
    head.append(create);
  }

  panel.append(head, buildGroupsBody());
  return panel;
}

function buildReady() {
  const wrap = document.createElement("div");
  wrap.className = "apps-groups-ready";
  wrap.append(buildGroupsPanel(), buildAppsPanel());
  return wrap;
}

function applyLock() {
  if (!container || !state.locked) {
    return;
  }
  container.querySelectorAll("button, input, select").forEach((control) => {
    control.disabled = true;
  });
}

function renderBody() {
  if (!container) {
    return;
  }
  let node;
  if (state.phase === STATE_LOADING) {
    node = buildLoading();
  } else if (state.phase === STATE_ERROR) {
    node = buildLoadError();
  } else {
    node = buildReady();
  }
  setPhase(state.phase);
  container.dataset.state = state.phase;
  container.replaceChildren(node);
  applyLock();
}

function findRow(id) {
  return container ? container.querySelector(`.group-row[data-group-id="${id}"]`) : null;
}

function findAppRow(slug) {
  return container ? container.querySelector(`.${APP_ROW_CLASS}[data-slug="${slug}"]`) : null;
}

function focusRowAction(id, selector) {
  const row = findRow(id);
  const target = row ? row.querySelector(selector) : null;
  if (target) {
    target.focus();
    return true;
  }
  return false;
}

function focusControl(id, selector) {
  const row = findRow(id);
  const target = row ? row.querySelector(selector) : null;
  if (!target || target.disabled) {
    return false;
  }
  target.focus();
  return true;
}

function focusAppsHeading() {
  const heading = document.getElementById("apps-groups-heading");
  if (heading) {
    heading.tabIndex = -1;
    heading.focus();
  }
}

function focusCreateControl() {
  const create = container ? container.querySelector("[data-create]") : null;
  if (state.layout.groups.length === 0 && create) {
    create.focus();
    return;
  }
  const newGroup = container ? container.querySelector("#new-group") : null;
  if (newGroup && !newGroup.disabled) {
    newGroup.focus();
    return;
  }
  const firstDelete = container
    ? container.querySelector(".group-row [data-delete]")
    : null;
  if (firstDelete) {
    firstDelete.focus();
    return;
  }
  focusAppsHeading();
}

function focusAfterLoad() {
  if (state.layout.groups.length === 0) {
    const create = container ? container.querySelector("[data-create]") : null;
    if (create) {
      create.focus();
      return;
    }
  }
  const newGroup = container ? container.querySelector("#new-group") : null;
  if (newGroup && !newGroup.disabled) {
    newGroup.focus();
    return;
  }
  const heading = container ? container.querySelector("#groups-heading") : null;
  if (heading) {
    heading.tabIndex = -1;
    heading.focus();
    return;
  }
  focusAppsHeading();
}

function focusAppAction(slug, selector) {
  const row = findAppRow(slug);
  const target = row ? row.querySelector(selector) : null;
  if (!target || target.disabled) {
    return false;
  }
  target.focus();
  return true;
}

function focusAppRow(slug) {
  const row = findAppRow(slug);
  if (!row) {
    return false;
  }
  row.tabIndex = -1;
  row.focus();
  return true;
}

function currentRowFocus() {
  const active = document.activeElement;
  if (!active || !active.closest) {
    return null;
  }
  const row = active.closest(".group-row");
  if (!row) {
    return null;
  }
  let selector = null;
  if (active.matches("[data-move]")) {
    selector = `[data-move="${active.dataset.move}"]`;
  } else if (active.matches("[data-rename]")) {
    selector = "[data-rename]";
  } else if (active.matches("[data-delete]")) {
    selector = "[data-delete]";
  } else if (active.matches(".group-row-input")) {
    selector = ".group-row-input";
  }
  return selector ? { id: row.dataset.groupId, selector } : null;
}

function currentAppsFocus() {
  const active = document.activeElement;
  if (!active || !active.closest) {
    return null;
  }
  const row = active.closest(`.${APP_ROW_CLASS}`);
  if (!row) {
    return null;
  }
  let selector = null;
  if (active.matches("[data-app-move]")) {
    selector = `[data-app-move="${active.dataset.appMove}"]`;
  } else if (active.matches(APP_SELECT)) {
    selector = APP_SELECT;
  }
  return selector ? { slug: row.dataset.slug, selector } : null;
}

function restoreRowFocus(focus) {
  if (!focus) {
    return false;
  }
  if (focusControl(focus.id, focus.selector)) {
    return true;
  }
  if (focusControl(focus.id, "[data-rename]")) {
    return true;
  }
  return focusControl(focus.id, "[data-delete]");
}

function restoreAppsFocus(focus) {
  if (!focus) {
    return false;
  }
  if (focusAppAction(focus.slug, focus.selector)) {
    return true;
  }
  if (focusAppAction(focus.slug, APP_SELECT)) {
    return true;
  }
  if (focusAppAction(focus.slug, `[data-app-move="${APP_MOVE_UP}"]`)) {
    return true;
  }
  if (focusAppAction(focus.slug, `[data-app-move="${APP_MOVE_DOWN}"]`)) {
    return true;
  }
  return focusAppRow(focus.slug);
}

function restoreAction() {
  if (!lastAction) {
    return false;
  }
  if (lastAction.kind === "create") {
    focusCreateControl();
    return true;
  }
  if (lastAction.kind === "group") {
    return restoreRowFocus({ id: lastAction.id, selector: lastAction.selector });
  }
  if (lastAction.kind === "app") {
    return restoreAppsFocus({
      slug: lastAction.slug,
      selector: lastAction.selector,
    });
  }
  return false;
}

function rerender() {
  const activeRename = state.renaming;
  const renameId = activeRename ? activeRename.id : null;
  const renameValue = activeRename ? activeRename.input.value : null;
  const renameFocused = activeRename
    ? document.activeElement === activeRename.input
    : false;
  const renameInvalid = activeRename
    ? activeRename.input.getAttribute("aria-invalid") === "true"
    : false;
  const renameError =
    activeRename && !activeRename.error.hidden
      ? activeRename.error.textContent
      : "";
  const focus = renameFocused ? null : currentRowFocus();
  const appFocus = renameFocused ? null : currentAppsFocus();
  if (activeRename) {
    state.renaming = null;
  }
  renderBody();
  if (renameId && state.layout.groups.some((group) => group.id === renameId)) {
    startRename(renameId, {
      value: renameValue,
      focus: renameFocused,
      invalid: renameInvalid,
      error: renameError,
    });
    restoreRowFocus(focus);
    restoreAppsFocus(appFocus);
    return;
  }
  restoreRowFocus(focus);
  restoreAppsFocus(appFocus);
}

function invalidateRename() {
  state.renaming = null;
}

function clearRowError(renaming) {
  renaming.input.setAttribute("aria-invalid", "false");
  if (renaming.error) {
    renaming.error.hidden = true;
    renaming.error.textContent = "";
  }
}

function startRename(id, options = {}) {
  if (state.renaming) {
    cancelRename(state.renaming.id, { focus: false });
  }
  const group = state.layout.groups.find((item) => item.id === id);
  const row = findRow(id);
  if (!group || !row) {
    return;
  }
  const nameNode = row.querySelector(".group-row-name");
  const error = row.querySelector(".group-row-error");
  if (!nameNode || !error) {
    return;
  }

  const input = document.createElement("input");
  input.className = "group-row-input";
  input.type = "text";
  input.maxLength = MAX_GROUP_NAME_LEN;
  input.value = options.value === undefined ? group.name : options.value;
  input.setAttribute("aria-label", "Group name");
  input.setAttribute("aria-invalid", options.invalid ? "true" : "false");
  input.setAttribute("aria-describedby", error.id);
  if (options.error) {
    error.textContent = options.error;
    error.hidden = false;
  }

  const renaming = { id, input, error, originalName: group.name };
  state.renaming = renaming;
  row.classList.add("is-renaming");

  input.addEventListener("keydown", (event) => {
    if (event.key === "Enter") {
      event.preventDefault();
      commitRename(id, { focus: true });
    } else if (event.key === "Escape") {
      event.preventDefault();
      event.stopPropagation();
      cancelRename(id, { focus: true });
    }
  });
  input.addEventListener("blur", () => {
    if (state.renaming === renaming) {
      commitRename(id, { focus: false });
    }
  });
  input.addEventListener("input", () => {
    clearRowError(renaming);
  });

  nameNode.replaceWith(input);
  if (options.focus === false) {
    return;
  }
  input.focus();
  if (options.value === undefined) {
    input.select();
  } else {
    input.setSelectionRange(input.value.length, input.value.length);
  }
}

function finishRename(renaming, name, options = {}) {
  state.renaming = null;
  const row = renaming.input.closest(".group-row");
  if (row) {
    row.classList.remove("is-renaming");
  }
  const span = document.createElement("span");
  span.className = "group-row-name";
  span.textContent = name;
  renaming.input.replaceWith(span);
  clearRowError(renaming);
  if (row) {
    for (const button of row.querySelectorAll("[data-move]")) {
      button.setAttribute(
        "aria-label",
        `Move group ${name} ${button.dataset.move}`
      );
    }
    const rename = row.querySelector("[data-rename]");
    if (rename) {
      rename.setAttribute("aria-label", `Rename group ${name}`);
    }
    const remove = row.querySelector("[data-delete]");
    if (remove) {
      remove.setAttribute("aria-label", `Delete group ${name}`);
    }
  }
  if (options.focus) {
    focusRowAction(renaming.id, "[data-rename]");
  }
}

function updateAppGroupName(id, name) {
  for (const section of container.querySelectorAll(".apps-group")) {
    if (section.dataset.groupId !== id) {
      continue;
    }
    const title = section.querySelector(".app-group-title");
    if (title) {
      title.textContent = name;
    }
    for (const label of section.querySelectorAll(".app-row-group")) {
      label.textContent = name;
    }
  }
  for (const select of container.querySelectorAll(APP_SELECT)) {
    for (const option of select.options) {
      if (option.value === id) {
        option.textContent = name;
      }
    }
  }
}

function commitRename(id, options = {}) {
  const renaming = state.renaming;
  if (!renaming || renaming.id !== id) {
    return;
  }
  const group = state.layout.groups.find((item) => item.id === id);
  if (!group) {
    finishRename(renaming, renaming.originalName, options);
    return;
  }
  const message = groupNameError(state.layout.groups, renaming.input.value, id);
  if (message) {
    renaming.input.setAttribute("aria-invalid", "true");
    renaming.error.textContent = message;
    renaming.error.hidden = false;
    if (options.focus) {
      renaming.input.focus();
    }
    return;
  }

  const value = renaming.input.value.trim();
  finishRename(renaming, value, options);
  if (value === group.name) {
    return;
  }
  state.layout = renameGroup(state.layout, id, value);
  lastAction = { kind: "group", id, selector: "[data-rename]" };
  if (options.focus) {
    rerender();
    focusRowAction(id, "[data-rename]");
  } else {
    updateAppGroupName(id, value);
  }
  persist();
  setStatus(`Group renamed to '${value}'.`);
}

function cancelRename(id, options = {}) {
  const renaming = state.renaming;
  if (!renaming || renaming.id !== id) {
    return;
  }
  finishRename(renaming, renaming.originalName, options);
}

function createGroup() {
  if (state.locked || state.loading || state.loadError) {
    return null;
  }
  if (state.layout.groups.length >= MAX_GROUPS) {
    return null;
  }
  const id = mintGroupId();
  const name = lowestFreeGroupName(state.layout.groups);
  state.layout = addGroup(state.layout, id, name);
  invalidateRename();
  lastAction = { kind: "create" };
  renderBody();
  persist();
  setStatus(`Group '${name}' created.`);
  startRename(id);
  return id;
}

function removeGroup(id) {
  if (state.locked) {
    return;
  }
  const index = state.layout.groups.findIndex((group) => group.id === id);
  if (index === -1) {
    return;
  }
  const group = state.layout.groups[index];
  invalidateRename();
  state.layout = deleteGroup(state.layout, id);
  lastAction = { kind: "group", id, selector: "[data-delete]" };
  renderBody();

  const next = state.layout.groups[index];
  const previous = state.layout.groups[index - 1];
  if (next) {
    focusRowAction(next.id, "[data-delete]");
  } else if (previous) {
    focusRowAction(previous.id, "[data-delete]");
  } else {
    focusCreateControl();
  }

  persist();
  const count = group.apps.length;
  setStatus(
    count > 0
      ? `Group '${group.name}' deleted — ${appCountText(count)} moved to Ungrouped.`
      : `Group '${group.name}' deleted.`
  );
}

function moveGroupBy(id, delta) {
  if (state.locked) {
    return;
  }
  const group = state.layout.groups.find((item) => item.id === id);
  if (!group) {
    return;
  }
  const next = moveGroup(state.layout, id, delta);
  if (equals(next, state.layout)) {
    return;
  }
  const direction = delta < 0 ? "up" : "down";
  state.layout = next;
  invalidateRename();
  lastAction = { kind: "group", id, selector: `[data-move="${direction}"]` };
  renderBody();
  if (!focusControl(id, `[data-move="${direction}"]`)) {
    focusRowAction(id, "[data-rename]");
  }
  persist();
  setStatus(`Group '${group.name}' moved ${direction}.`);
}

function moveAppBy(slug, delta) {
  if (state.locked) {
    return;
  }
  const next = moveWithin(state.layout, [slug], delta);
  if (equals(next, state.layout)) {
    return;
  }
  const name = appEntry(slug).name;
  const direction = delta < 0 ? APP_MOVE_UP : APP_MOVE_DOWN;
  state.layout = next;
  invalidateRename();
  lastAction = { kind: "app", slug, selector: `[data-app-move="${direction}"]` };
  renderBody();
  if (!focusAppAction(slug, `[data-app-move="${direction}"]`)) {
    if (!focusAppAction(slug, APP_SELECT)) {
      focusAppRow(slug);
    }
  }
  persist();
  setStatus(`${name} moved ${direction}.`);
}

function moveAppToGroup(slug, destinationId) {
  if (state.locked) {
    return;
  }
  if (currentGroupId(slug) === destinationId) {
    return;
  }
  const layout = state.layout;
  let destinationName = UNGROUPED_NAME;
  let destinationLength = layout.ungrouped.length;
  if (destinationId !== null) {
    const group = layout.groups.find((item) => item.id === destinationId);
    if (!group) {
      return;
    }
    destinationName = group.name;
    destinationLength = group.apps.length;
  }
  const next = moveSelection(layout, [slug], destinationId, destinationLength);
  if (equals(next, layout)) {
    return;
  }
  const name = appEntry(slug).name;
  state.layout = next;
  invalidateRename();
  lastAction = { kind: "app", slug, selector: APP_SELECT };
  renderBody();
  focusAppAction(slug, APP_SELECT);
  persist();
  setStatus(
    destinationId === null
      ? `Moved ${name} to Ungrouped.`
      : `Moved ${name} to '${destinationName}'.`
  );
}

function flush() {
  if (inFlight || !pending) {
    return;
  }
  const sent = pending;
  pending = null;
  inFlight = true;
  setChip("saving");
  notify();

  request("PUT", ENDPOINT, { layout: sent }, { keepalive: true })
    .then((data) => {
      const canonical = clone(data.portal.layout);
      state.confirmed = canonical;
      if (!pending && !equals(canonical, state.layout)) {
        state.layout = clone(canonical);
        rerender();
      }
      setChip("saved");
      if (!pending && announceSuccess) {
        announceSuccess = false;
        announceSaved();
      }
      window.dispatchEvent(
        new CustomEvent("webtools:apps-reordered", {
          detail: { slugs: slugOrder(state.confirmed) },
        })
      );
    })
    .catch((error) => {
      pending = null;
      announceSuccess = false;
      if (error.status === 401) {
        return;
      }
      state.layout = clone(state.confirmed);
      rerender();
      setChip("error");
      setStatus(SAVE_ERROR_MESSAGE, "error");
      if (!restoreAction()) {
        focusAppsHeading();
      }
    })
    .finally(() => {
      inFlight = false;
      notify();
      if (pending) {
        flush();
      }
    });
}

function persist(layoutDoc = state.layout) {
  pending = clone(layoutDoc);
  announceSuccess = true;
  if (!inFlight) {
    flush();
  }
}

async function load(options = {}) {
  state.loading = true;
  state.loadError = false;
  state.phase = STATE_LOADING;
  invalidateRename();
  renderBody();
  try {
    const [portalData, appsData] = await Promise.all([
      request("GET", ENDPOINT),
      request("GET", APPS_ENDPOINT),
    ]);
    state.confirmed = clone(portalData.portal.layout);
    state.layout = clone(portalData.portal.layout);
    state.catalog = new Map(appsData.apps.map((app) => [app.slug, app]));
    state.loading = false;
    state.phase = STATE_READY;
    setChip("saved");
    renderBody();
    if (options.focusAfter) {
      focusAfterLoad();
    }
  } catch (error) {
    state.loading = false;
    if (error.status === 401) {
      return;
    }
    state.loadError = true;
    state.phase = STATE_ERROR;
    renderBody();
    if (options.focusAfter) {
      const retry = container
        ? container.querySelector("#apps-groups-retry")
        : null;
      if (retry) {
        retry.focus();
      }
    }
  }
}

function isBusy() {
  return inFlight || pending !== null;
}

let callbacks = { onBusyChange: () => {} };

export function initLayout(options = {}) {
  callbacks = options;

  if (!container) {
    return { isBusy: () => false, setLocked: () => {} };
  }

  document.addEventListener("keydown", (event) => {
    if (event.key !== "Escape" || !state.renaming) {
      return;
    }
    if (document.querySelector("dialog[open]")) {
      return;
    }
    event.preventDefault();
    cancelRename(state.renaming.id, { focus: true });
  });

  container.addEventListener("click", (event) => {
    if (event.target.closest("#apps-groups-retry")) {
      load({ focusAfter: true });
      return;
    }
    if (event.target.closest("[data-create]")) {
      createGroup();
      return;
    }
    if (event.target.closest("#new-group")) {
      createGroup();
      return;
    }
    const groupRow = event.target.closest(".group-row");
    if (groupRow) {
      const id = groupRow.dataset.groupId;
      const move = event.target.closest("[data-move]");
      if (move) {
        moveGroupBy(id, move.dataset.move === "up" ? -1 : 1);
        return;
      }
      if (event.target.closest("[data-rename]")) {
        startRename(id);
        return;
      }
      if (event.target.closest("[data-delete]")) {
        removeGroup(id);
      }
      return;
    }

    const appRow = event.target.closest(`.${APP_ROW_CLASS}`);
    if (!appRow) {
      return;
    }
    const move = event.target.closest("[data-app-move]");
    if (move) {
      moveAppBy(
        appRow.dataset.slug,
        move.dataset.appMove === APP_MOVE_UP ? -1 : 1
      );
    }
  });

  container.addEventListener("change", (event) => {
    const select = event.target.closest(APP_SELECT);
    if (!select) {
      return;
    }
    const row = select.closest(`.${APP_ROW_CLASS}`);
    if (!row) {
      return;
    }
    moveAppToGroup(row.dataset.slug, select.value === "" ? null : select.value);
  });

  window.addEventListener("pagehide", () => {
    if (!pending) {
      return;
    }
    request("PUT", ENDPOINT, { layout: pending }, { keepalive: true }).catch(
      () => {}
    );
    pending = null;
  });

  load();

  return {
    isBusy,
    setLocked(value) {
      state.locked = value;
      if (value) {
        applyLock();
      } else {
        rerender();
      }
    },
  };
}
