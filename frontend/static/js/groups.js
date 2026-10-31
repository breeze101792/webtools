import { request } from "./api.js";
import { setStatus } from "./shell.js";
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
} from "./home/layout.js";

const ENDPOINT = "/api/settings/portal";
const APPS_ENDPOINT = "/api/apps";
const SAVE_ERROR_MESSAGE = "Could not save the layout. Your change was undone.";
const SVG_NS = "http://www.w3.org/2000/svg";
const SKELETON_ROWS = 4;
const APP_ICON_SIZE = 20;
const UNGROUPED_NAME = "Ungrouped";
const APP_ROW_CLASS = "app-row";
const APP_SELECT = "[data-app-select]";
const APP_MOVE_UP = "up";
const APP_MOVE_DOWN = "down";
const CHIP_TEXT = {
  saved: "All changes saved",
  saving: "Saving…",
  error: "Could not save — change undone.",
};

const panel = document.querySelector(".groups-panel");
const body = document.getElementById("groups-body");
const countNode = document.getElementById("groups-count");
const chip = document.getElementById("groups-save");
const newGroupButton = document.getElementById("new-group");
const note = document.getElementById("groups-note");
const appsPanel = document.querySelector(".apps-panel");
const appsBody = document.getElementById("apps-body");

const state = {
  confirmed: { groups: [], ungrouped: [] },
  layout: { groups: [], ungrouped: [] },
  catalog: new Map(),
  loading: true,
  loadError: false,
  renaming: null,
};

let inFlight = false;
let pending = null;

function svgIcon(kind) {
  const svg = document.createElementNS(SVG_NS, "svg");
  svg.setAttribute("aria-hidden", "true");
  svg.setAttribute("focusable", "false");
  if (kind === "folder") {
    svg.setAttribute("viewBox", "0 0 24 24");
    const path = document.createElementNS(SVG_NS, "path");
    path.setAttribute("d", "M3 7a2 2 0 012-2h4l2 2h8a2 2 0 012 2v9a2 2 0 01-2 2H5a2 2 0 01-2-2z");
    svg.append(path);
    return svg;
  }
  svg.setAttribute("viewBox", "0 0 16 16");
  const path = document.createElementNS(SVG_NS, "path");
  path.setAttribute(
    "d",
    kind === "up" ? "M4 10l4-4 4 4" : "M4 6l4 4 4-4"
  );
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
}

function setCount() {
  if (!countNode) {
    return;
  }
  if (state.loading || state.loadError) {
    countNode.textContent = `— of ${MAX_GROUPS}`;
    return;
  }
  countNode.textContent = `${state.layout.groups.length} of ${MAX_GROUPS}`;
}

function updateToolbar() {
  if (!chip) {
    return;
  }
  chip.hidden = state.loading || state.loadError;
  if (newGroupButton) {
    newGroupButton.disabled =
      state.loading ||
      state.loadError ||
      state.layout.groups.length >= MAX_GROUPS;
    if (state.layout.groups.length >= MAX_GROUPS && !state.loading && !state.loadError) {
      newGroupButton.setAttribute("aria-describedby", "groups-limit");
    } else {
      newGroupButton.removeAttribute("aria-describedby");
    }
  }
}

function buildLoading(message) {
  const wrap = document.createElement("div");
  wrap.className = "groups-loading";
  wrap.setAttribute("aria-hidden", "true");
  for (let index = 0; index < SKELETON_ROWS; index += 1) {
    const row = document.createElement("div");
    row.className = "skeleton-row";
    wrap.append(row);
  }
  const status = document.createElement("p");
  status.className = "sr-only";
  status.setAttribute("role", "status");
  status.textContent = message;
  const fragment = document.createDocumentFragment();
  fragment.append(wrap, status);
  return fragment;
}

function buildLoadError(titleText, sentenceText) {
  const wrap = document.createElement("div");
  wrap.className = "groups-load-error";
  wrap.setAttribute("role", "alert");

  const title = document.createElement("p");
  title.className = "groups-load-error-title";
  title.textContent = titleText;

  const sentence = document.createElement("p");
  sentence.textContent = sentenceText;

  const retry = document.createElement("button");
  retry.type = "button";
  retry.setAttribute("data-retry", "");
  retry.textContent = "Retry";

  wrap.append(title, sentence, retry);
  return wrap;
}

function buildEmpty() {
  const wrap = document.createElement("div");
  wrap.className = "groups-empty";

  const title = document.createElement("p");
  title.className = "groups-empty-title";
  title.textContent = "No groups yet";

  const sentence = document.createElement("p");
  sentence.textContent = "Apps appear in one grid on Home until you create a group.";

  const create = document.createElement("button");
  create.type = "button";
  create.className = "primary";
  create.setAttribute("data-create", "");
  create.textContent = "Create a group";

  wrap.append(svgIcon("folder"), title, sentence, create);
  return wrap;
}

function buildAppsEmpty() {
  const wrap = document.createElement("div");
  wrap.className = "groups-empty";

  const title = document.createElement("p");
  title.className = "groups-empty-title";
  title.textContent = "No apps are registered.";

  const sentence = document.createElement("p");
  sentence.textContent = "Add an app to the portal registry to see it here.";

  wrap.append(title, sentence);
  return wrap;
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

  const group = document.createElement("span");
  group.className = "app-row-group";
  group.textContent = currentGroupName(slug, sectionName);

  const description = document.createElement("span");
  description.className = "app-row-desc";
  description.textContent = entry.description || "";

  text.append(name, group, description);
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
  if (groupId === null) {
    section.classList.add("apps-group-ungrouped");
    section.setAttribute("data-ungrouped", "");
  } else {
    section.dataset.groupId = groupId;
  }

  const head = document.createElement("div");
  head.className = "apps-group-head";

  const title = document.createElement("h3");
  title.className = "app-group-title";
  title.textContent = name;

  const count = document.createElement("span");
  count.className = "app-group-count muted";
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

function buildAppsList() {
  const list = document.createDocumentFragment();
  for (const group of state.layout.groups) {
    list.append(buildAppsSection(group.id, group.name, group.apps));
  }
  list.append(
    buildAppsSection(null, UNGROUPED_NAME, state.layout.ungrouped)
  );
  return list;
}

function renderAppsBody() {
  if (!appsBody) {
    return;
  }
  if (state.loading) {
    appsBody.replaceChildren(buildLoading("Loading apps…"));
  } else if (state.loadError) {
    appsBody.replaceChildren(
      buildLoadError(
        "Could not load apps and groups.",
        "The portal did not return the app list."
      )
    );
  } else if (state.catalog.size === 0) {
    appsBody.replaceChildren(buildAppsEmpty());
  } else {
    appsBody.replaceChildren(buildAppsList());
  }
}

function findAppRow(slug) {
  if (!appsBody) {
    return null;
  }
  for (const row of appsBody.querySelectorAll(`.${APP_ROW_CLASS}`)) {
    if (row.dataset.slug === slug) {
      return row;
    }
  }
  return null;
}

function updateAppGroupName(groupId, name) {
  if (!appsBody) {
    return;
  }
  for (const section of appsBody.querySelectorAll(".apps-group")) {
    if (section.dataset.groupId === groupId) {
      const title = section.querySelector(".app-group-title");
      if (title) {
        title.textContent = name;
      }
    }
  }
  for (const option of appsBody.querySelectorAll(".app-row-select option")) {
    if (option.value === groupId) {
      option.textContent = name;
    }
  }
  for (const row of appsBody.querySelectorAll(`.${APP_ROW_CLASS}`)) {
    const group = state.layout.groups.find((item) =>
      item.apps.includes(row.dataset.slug)
    );
    const label = row.querySelector(".app-row-group");
    if (label) {
      label.textContent = group ? group.name : UNGROUPED_NAME;
    }
  }
}

function focusAppAction(slug, selector) {
  const row = findAppRow(slug);
  if (!row) {
    return false;
  }
  const target = row.querySelector(selector);
  if (!target || target.disabled) {
    return false;
  }
  target.focus();
  return true;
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

function focusAppRow(slug) {
  const row = findAppRow(slug);
  if (!row) {
    return false;
  }
  row.tabIndex = -1;
  row.focus();
  return true;
}

function restoreAppsFocus(focus) {
  if (!focus) {
    return;
  }
  if (focusAppAction(focus.slug, focus.selector)) {
    return;
  }
  if (focusAppAction(focus.slug, APP_SELECT)) {
    return;
  }
  if (focusAppAction(focus.slug, `[data-app-move="${APP_MOVE_UP}"]`)) {
    return;
  }
  if (focusAppAction(focus.slug, `[data-app-move="${APP_MOVE_DOWN}"]`)) {
    return;
  }
  focusAppRow(focus.slug);
}

function updateRowLabels(row, name) {
  for (const button of row.querySelectorAll("[data-move]")) {
    const direction = button.dataset.move;
    button.setAttribute("aria-label", `Move group ${name} ${direction}`);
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

function buildRow(group, index) {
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
  updateRowLabels(row, group.name);
  return row;
}

function buildList() {
  const list = document.createElement("ol");
  list.className = "groups-list";
  list.setAttribute("role", "list");
  state.layout.groups.forEach((group, index) => {
    list.append(buildRow(group, index));
  });

  if (state.layout.groups.length < MAX_GROUPS) {
    return list;
  }

  const limit = document.createElement("p");
  limit.className = "groups-limit";
  limit.id = "groups-limit";
  limit.textContent = `You've reached the ${MAX_GROUPS}-group limit. Delete a group to add another.`;
  const fragment = document.createDocumentFragment();
  fragment.append(list, limit);
  return fragment;
}

function renderBody() {
  if (!body) {
    return;
  }
  if (state.loading) {
    body.replaceChildren(buildLoading("Loading groups…"));
  } else if (state.loadError) {
    body.replaceChildren(
      buildLoadError(
        "Could not load apps and groups.",
        "The portal did not return the layout."
      )
    );
  } else if (state.layout.groups.length === 0) {
    body.replaceChildren(buildEmpty());
  } else {
    body.replaceChildren(buildList());
  }
}

function renderAll() {
  if (panel) {
    panel.setAttribute("aria-busy", String(state.loading));
    panel.dataset.state = state.loading
      ? "loading"
      : state.loadError
        ? "load-error"
        : state.layout.groups.length === 0
          ? "empty"
          : "normal";
  }
  if (appsPanel) {
    appsPanel.setAttribute("aria-busy", String(state.loading));
    appsPanel.dataset.state = state.loading
      ? "loading"
      : state.loadError
        ? "load-error"
        : state.catalog.size === 0
          ? "empty"
          : "normal";
  }
  setCount();
  updateToolbar();
  renderBody();
  renderAppsBody();

  if (note) {
    const showNote = !state.loading && !state.loadError && state.layout.groups.length > 0;
    if (!showNote) {
      note.textContent = "";
    } else {
      const count = state.layout.ungrouped.length;
      note.textContent = `Ungrouped: ${appCountText(count)} · Changes save automatically.`;
    }
  }
}

function findRow(id) {
  if (!body) {
    return null;
  }
  for (const row of body.querySelectorAll(".group-row")) {
    if (row.dataset.groupId === id) {
      return row;
    }
  }
  return null;
}

function focusRowAction(id, selector) {
  const row = findRow(id);
  if (!row) {
    return;
  }
  const target = row.querySelector(selector);
  if (target) {
    target.focus();
  }
}

function focusControl(id, selector) {
  const row = findRow(id);
  if (!row) {
    return false;
  }
  const target = row.querySelector(selector);
  if (!target || target.disabled) {
    return false;
  }
  target.focus();
  return true;
}

function focusCreateControl() {
  const create = body ? body.querySelector("[data-create]") : null;
  if (state.layout.groups.length === 0 && create) {
    create.focus();
    return;
  }
  if (newGroupButton && !newGroupButton.disabled) {
    newGroupButton.focus();
    return;
  }
  const firstDelete = body ? body.querySelector(".group-row [data-delete]") : null;
  if (firstDelete) {
    firstDelete.focus();
  }
}

function restoreRowFocus(focus) {
  if (!focus) {
    return;
  }
  if (focusControl(focus.id, focus.selector)) {
    return;
  }
  if (focusControl(focus.id, "[data-rename]")) {
    return;
  }
  focusControl(focus.id, "[data-delete]");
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
  renderAll();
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
  const span = document.createElement("span");
  span.className = "group-row-name";
  span.textContent = name;
  renaming.input.replaceWith(span);
  clearRowError(renaming);
  if (row) {
    updateRowLabels(row, name);
  }
  if (options.focus) {
    focusRowAction(renaming.id, "[data-rename]");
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
  updateAppGroupName(id, value);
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
  if (state.layout.groups.length >= MAX_GROUPS) {
    setStatus(`You can have up to ${MAX_GROUPS} groups.`, "error");
    return null;
  }
  const id = mintGroupId();
  const name = lowestFreeGroupName(state.layout.groups);
  state.layout = addGroup(state.layout, id, name);
  invalidateRename();
  renderAll();
  persist();
  setStatus(`Group '${name}' created.`);
  startRename(id);
  return id;
}

function removeGroup(id) {
  const index = state.layout.groups.findIndex((group) => group.id === id);
  if (index === -1) {
    return;
  }
  const group = state.layout.groups[index];
  invalidateRename();
  state.layout = deleteGroup(state.layout, id);
  renderAll();
  persist();

  const next = state.layout.groups[index];
  const previous = state.layout.groups[index - 1];
  if (next) {
    focusRowAction(next.id, "[data-delete]");
  } else if (previous) {
    focusRowAction(previous.id, "[data-delete]");
  } else {
    focusCreateControl();
  }

  const count = group.apps.length;
  setStatus(
    count > 0
      ? `Group '${group.name}' deleted — ${appCountText(count)} moved to Ungrouped.`
      : `Group '${group.name}' deleted.`
  );
}

function moveGroupBy(id, delta) {
  const group = state.layout.groups.find((item) => item.id === id);
  if (!group) {
    return;
  }
  const next = moveGroup(state.layout, id, delta);
  if (equals(next, state.layout)) {
    return;
  }
  state.layout = next;
  invalidateRename();
  renderAll();
  const direction = delta < 0 ? "up" : "down";
  if (!focusControl(id, `[data-move="${direction}"]`)) {
    focusRowAction(id, "[data-rename]");
  }
  persist();
  setStatus(`Group '${group.name}' moved ${delta < 0 ? "up" : "down"}.`);
}

function moveAppBy(slug, delta) {
  const next = moveWithin(state.layout, [slug], delta);
  if (equals(next, state.layout)) {
    return;
  }
  const name = appEntry(slug).name;
  const direction = delta < 0 ? APP_MOVE_UP : APP_MOVE_DOWN;
  state.layout = next;
  invalidateRename();
  renderAll();
  if (!focusAppAction(slug, `[data-app-move="${direction}"]`)) {
    if (!focusAppAction(slug, APP_SELECT)) {
      focusAppRow(slug);
    }
  }
  persist();
  setStatus(`${name} moved ${direction}.`);
}

function moveAppToGroup(slug, destinationId) {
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
  renderAll();
  focusAppAction(slug, APP_SELECT);
  persist();
  setStatus(`Moved ${name} to '${destinationName}'.`);
}

function flush() {
  if (inFlight || !pending) {
    return;
  }
  const sent = pending;
  pending = null;
  inFlight = true;
  setChip("saving");

  request("PUT", ENDPOINT, { layout: sent }, { keepalive: true })
    .then((data) => {
      const canonical = clone(data.portal.layout);
      state.confirmed = canonical;
      if (!pending && !equals(canonical, state.layout)) {
        state.layout = clone(canonical);
        rerender();
      }
      setChip("saved");
      window.dispatchEvent(
        new CustomEvent("webtools:apps-reordered", {
          detail: { slugs: slugOrder(state.confirmed) },
        })
      );
    })
    .catch(() => {
      pending = null;
      state.layout = clone(state.confirmed);
      rerender();
      setChip("error");
      setStatus(SAVE_ERROR_MESSAGE, "error");
    })
    .finally(() => {
      inFlight = false;
      if (pending) {
        flush();
      }
    });
}

function persist(layoutDoc = state.layout) {
  pending = clone(layoutDoc);
  if (!inFlight) {
    flush();
  }
}

async function load(options = {}) {
  state.loading = true;
  state.loadError = false;
  invalidateRename();
  renderAll();
  try {
    const [portalData, appsData] = await Promise.all([
      request("GET", ENDPOINT),
      request("GET", APPS_ENDPOINT),
    ]);
    state.confirmed = clone(portalData.portal.layout);
    state.layout = clone(portalData.portal.layout);
    state.catalog = new Map(
      appsData.apps.map((app) => [app.slug, app])
    );
    state.loading = false;
    renderAll();
    if (options.focusAfter) {
      focusCreateControl();
    }
  } catch (error) {
    state.loading = false;
    state.loadError = true;
    renderAll();
    if (options.focusAfter) {
      const retry =
        (body && body.querySelector("[data-retry]")) ||
        (appsBody && appsBody.querySelector("[data-retry]"));
      if (retry) {
        retry.focus();
      }
    }
  }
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

if (newGroupButton) {
  newGroupButton.addEventListener("click", () => createGroup());
}

if (body) {
  body.addEventListener("click", (event) => {
    if (event.target.closest("[data-retry]")) {
      load({ focusAfter: true });
      return;
    }
    if (event.target.closest("[data-create]")) {
      createGroup();
      return;
    }
    const row = event.target.closest(".group-row");
    if (!row) {
      return;
    }
    const id = row.dataset.groupId;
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
  });
}

if (appsBody) {
  appsBody.addEventListener("click", (event) => {
    if (event.target.closest("[data-retry]")) {
      load({ focusAfter: true });
      return;
    }
    const row = event.target.closest(`.${APP_ROW_CLASS}`);
    if (!row) {
      return;
    }
    const move = event.target.closest("[data-app-move]");
    if (move) {
      moveAppBy(
        row.dataset.slug,
        move.dataset.appMove === APP_MOVE_UP ? -1 : 1
      );
    }
  });

  appsBody.addEventListener("change", (event) => {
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
}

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
