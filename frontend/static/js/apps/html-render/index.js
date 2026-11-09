import { probe } from "../../api.js";
import { client, toolUrl } from "./client.js";
import { state, set, subscribe } from "./state.js";
import { renderAll, renderBar, renderRoots, visibleTools, el, MAX_SAVED_FOLDERS, MAX_NICKNAME_LENGTH, LIMIT_ERROR_OWNER, DEFAULT_SORT, isSortMode } from "./ui.js";

const NO_TOOL_MESSAGE = "Last file is gone. Pick another.";
const RAIL_STORAGE_KEY = "webtools:rail-hidden";
const RAIL_WIDTH_KEY = "webtools:rail-width";
const SORT_STORAGE_KEY = "webtools:file-sort";
const MIN_RAIL_WIDTH = 180;
const MAX_RAIL_WIDTH = 520;
const RAIL_WIDTH_STEP = 16;
const RAIL_DEFAULT_WIDTH = 280;

const MAX_NICKNAME_MESSAGE = `Keep the nickname to ${MAX_NICKNAME_LENGTH} characters or fewer.`;
const PATH_EMPTY_MESSAGE = "Enter a folder path.";
const PATH_MISSING_MESSAGE = "There is no folder at that path.";
const PATH_IS_FILE_MESSAGE = "That path is a file, not a folder.";
const PATH_OUTSIDE_MESSAGE = "That path is outside the allowed roots.";
const FOLDER_CHECK_FAILED_MESSAGE = "Could not check that folder. Try again.";
const SAVE_FAILED_MESSAGE = "Could not save this folder. Try again.";
const DUPLICATE_FOLDER_PREFIX = "That folder is already saved as ";
const ADD_ERROR_OWNER = "field";
const FOLDER_ERROR_MESSAGES = new Map([
  ["Folder does not exist", PATH_MISSING_MESSAGE],
  ["Not a directory", PATH_IS_FILE_MESSAGE],
  ["Folder is not a directory", PATH_IS_FILE_MESSAGE],
  ["Path is outside the allowed roots", PATH_OUTSIDE_MESSAGE],
  ["Invalid folder nickname", MAX_NICKNAME_MESSAGE],
]);

function railHidden() {
  try {
    return window.localStorage.getItem(RAIL_STORAGE_KEY) === "1";
  } catch (error) {
    return false;
  }
}

function storedRailWidth() {
  try {
    const value = Number(window.localStorage.getItem(RAIL_WIDTH_KEY));
    return Number.isFinite(value) && value >= MIN_RAIL_WIDTH ? value : null;
  } catch (error) {
    return null;
  }
}

function applyRailWidth(width) {
  const clamped = Math.min(MAX_RAIL_WIDTH, Math.max(MIN_RAIL_WIDTH, Math.round(width)));
  document.documentElement.style.setProperty("--rail-w", `${clamped}px`);
  el("rail-resizer").setAttribute("aria-valuenow", String(clamped));
  try {
    window.localStorage.setItem(RAIL_WIDTH_KEY, String(clamped));
  } catch (error) {
    // Storage is optional; the size still applies for this page.
  }
}

function railWidth() {
  return document.querySelector(".rail").getBoundingClientRect().width;
}

function applyRail(hidden) {
  document.body.classList.toggle("rail-hidden", hidden);
  const toggle = el("rail-toggle");
  toggle.setAttribute("aria-expanded", String(!hidden));
  toggle.title = hidden ? "Show the file list" : "Hide the file list";
  try {
    window.localStorage.setItem(RAIL_STORAGE_KEY, hidden ? "1" : "0");
  } catch (error) {
    // Storage is optional; the toggle still works for this page.
  }
}

function storedSort() {
  try {
    const value = window.localStorage.getItem(SORT_STORAGE_KEY);
    return isSortMode(value) ? value : DEFAULT_SORT;
  } catch (error) {
    return DEFAULT_SORT;
  }
}

function applySort(mode) {
  const sort = isSortMode(mode) ? mode : DEFAULT_SORT;
  set({ sort, active: 0 });
  try {
    window.localStorage.setItem(SORT_STORAGE_KEY, sort);
  } catch (error) {
    // Storage is optional; the sort still applies for this page.
  }
}

function folderName(path) {
  return path.split("/").filter(Boolean).pop() || path;
}

// Count code points, matching Python len() on the server.
function nicknameLength(text) {
  return [...text].length;
}

function withFolder(folders, path, name) {
  const existing = folders.find((entry) => entry.path === path);
  const label = (name || "").trim() || (existing && existing.name) || folderName(path);
  return [{ path, name: label }, ...folders.filter((entry) => entry.path !== path)];
}

function isTextInput(target) {
  return target instanceof HTMLElement && (
    target.tagName === "INPUT" || target.tagName === "TEXTAREA" || target.isContentEditable
  );
}

function withFullStop(message) {
  return /[.!?]$/.test(message) ? message : `${message}.`;
}

function folderErrorMessage(error) {
  if (!error.status) {
    return FOLDER_CHECK_FAILED_MESSAGE;
  }
  return FOLDER_ERROR_MESSAGES.get(error.message)
    || withFullStop(error.message || FOLDER_CHECK_FAILED_MESSAGE);
}

function duplicateMessage(name) {
  return `${DUPLICATE_FOLDER_PREFIX}"${name}".`;
}

function saveErrorMessage(error) {
  if (error.status === 400 && error.message) {
    return FOLDER_ERROR_MESSAGES.get(error.message) || withFullStop(error.message);
  }
  return SAVE_FAILED_MESSAGE;
}

function addField(field) {
  return field === "nickname" ? el("folder-name-input") : el("folder-input");
}

function showFieldError(field, message) {
  for (const input of [el("folder-input"), el("folder-name-input")]) {
    input.removeAttribute("aria-invalid");
    input.removeAttribute("aria-describedby");
  }
  const input = addField(field);
  const error = el("folder-add-error");
  error.dataset.owner = ADD_ERROR_OWNER;
  input.setAttribute("aria-invalid", "true");
  input.setAttribute("aria-describedby", "folder-add-error");
  error.textContent = message;
  error.hidden = false;
  input.focus();
}

function clearFieldError() {
  for (const input of [el("folder-input"), el("folder-name-input")]) {
    input.removeAttribute("aria-invalid");
    input.removeAttribute("aria-describedby");
  }
  const error = el("folder-add-error");
  if (error.dataset.owner === LIMIT_ERROR_OWNER) {
    return;
  }
  delete error.dataset.owner;
  error.textContent = "";
  error.hidden = true;
}

function showEditError(form, field, message) {
  for (const input of form.querySelectorAll(".folder-edit-input")) {
    input.removeAttribute("aria-invalid");
    input.removeAttribute("aria-describedby");
  }
  const input = field === "nickname"
    ? form.querySelector('input[name="nickname"]')
    : form.querySelector(".folder-edit-path");
  const error = form.querySelector(".folder-edit-error");
  input.setAttribute("aria-invalid", "true");
  input.setAttribute("aria-describedby", "folder-edit-error");
  error.textContent = message;
  error.hidden = false;
  input.focus();
}

function clearEditError(form) {
  for (const input of form.querySelectorAll(".folder-edit-input")) {
    input.removeAttribute("aria-invalid");
    input.removeAttribute("aria-describedby");
  }
  const error = form.querySelector(".folder-edit-error");
  error.textContent = "";
  error.hidden = true;
}

function editButton(path) {
  return Array.from(el("folder-list").querySelectorAll(".folder-edit"))
    .find((button) => button.dataset.path === path) || null;
}

function folderItem(path) {
  return Array.from(el("folder-list").querySelectorAll(".folder-item"))
    .find((item) => item.dataset.path === path) || null;
}

function focusEditButton(path) {
  const button = editButton(path);
  if (button) {
    button.focus();
  }
}

function focusAfterRemove(index) {
  const rows = el("folder-list").querySelectorAll(".folder-row");
  const target = rows[index] || rows[index - 1];
  if (target) {
    target.focus();
  } else {
    el("folder-input").focus();
  }
}

function openEdit(path) {
  set({ editing: path });
  const input = el("folder-edit-path");
  if (input) {
    input.focus();
    input.select();
  }
}

function cancelEdit(path) {
  set({ editing: null });
  focusEditButton(path);
}

async function loadRoots() {
  try {
    const data = await client.roots();
    renderRoots(data.roots);
  } catch (error) {
    // Roots are a convenience; the scan error path reports real failures.
  }
}

async function scan(path, name = "", options = {}) {
  const trimmed = path.trim();
  if (!trimmed) {
    return { field: "path", message: PATH_EMPTY_MESSAGE };
  }
  const nickname = name.trim();
  if (nicknameLength(nickname) > MAX_NICKNAME_LENGTH) {
    return { field: "nickname", message: MAX_NICKNAME_MESSAGE };
  }

  set({ scanning: true, error: null, notice: null, editing: null });
  try {
    const listing = await client.folder(trimmed);
    if (options.fromRow && !state.folders.some((entry) => entry.path === listing.root)) {
      set({ scanning: false });
      return { ok: true };
    }
    if (options.checkDuplicate) {
      const duplicate = state.folders.find((entry) => entry.path === listing.root);
      if (duplicate) {
        set({ scanning: false });
        return { field: "path", message: duplicateMessage(duplicate.name) };
      }
    }

    const stillListed = listing.tools.some((tool) => tool.rel === state.selected);
    const folders = withFolder(state.folders, listing.root, name);
    clearFieldError();
    set({
      scanning: false,
      root: listing.root,
      token: listing.token,
      tools: listing.tools,
      truncated: listing.truncated,
      folders,
      filter: "",
      active: 0,
      selected: stillListed ? state.selected : null,
      toolUrl: stillListed ? state.toolUrl : null,
    });
    el("folder-input").value = listing.root;
    el("folder-name-input").value = "";
    el("filter-input").value = "";
    await client.saveSettings({ root: listing.root, folders }).catch(() => {});
    return { ok: true };
  } catch (error) {
    set({ scanning: false });
    return { field: "path", message: folderErrorMessage(error) };
  }
}

async function selectTool(rel, options = {}) {
  const persist = options.persist !== false;
  const index = visibleTools(state).findIndex((tool) => tool.rel === rel);
  if (index >= 0) {
    set({ active: index });
  }
  if (state.selected === rel && state.toolUrl) {
    return;
  }

  const url = toolUrl(state.token, rel);
  set({ selected: rel, toolUrl: null, error: null, notice: null });
  try {
    await probe(url);
  } catch (error) {
    set({ error: `Could not load ${rel}: ${error.message}` });
    return;
  }

  set({ toolUrl: url });
  if (persist) {
    await client.saveSettings({ last_tool: rel }).catch(() => {});
  }
}

async function restore() {
  let settings;
  try {
    settings = await client.settings();
  } catch (error) {
    set({ error: error.message });
    return;
  }
  if (!settings.root) {
    return;
  }

  el("folder-input").value = settings.root;
  set({
    root: settings.root,
    token: settings.token,
    folders: settings.folders || [],
    restoring: true,
    scanning: true,
  });

  let listing;
  try {
    listing = await client.folder(settings.root);
  } catch (error) {
    set({
      restoring: false,
      scanning: false,
      root: null,
      token: null,
      tools: [],
      notice: `Saved folder is unavailable. ${error.message}`,
    });
    await client.saveSettings({ root: null }).catch(() => {});
    return;
  }

  const knownRoot = state.folders.some((entry) => entry.path === listing.root);
  const folders = knownRoot ? state.folders : withFolder(state.folders, listing.root);
  set({
    restoring: false,
    scanning: false,
    root: listing.root,
    token: listing.token,
    tools: listing.tools,
    truncated: listing.truncated,
    folders,
    active: 0,
  });
  el("folder-name-input").value = "";
  if (!knownRoot) {
    await client.saveSettings({ folders }).catch(() => {});
  }

  const last = settings.last_tool;
  if (!last) {
    return;
  }
  if (listing.tools.some((tool) => tool.rel === last)) {
    await selectTool(last, { persist: false });
  } else {
    set({ notice: NO_TOOL_MESSAGE });
    await client.saveSettings({ last_tool: null }).catch(() => {});
  }
}

async function removeFolder(path) {
  const index = state.folders.findIndex((entry) => entry.path === path);
  const folders = state.folders.filter((entry) => entry.path !== path);
  const editing = state.editing;
  const patch = { folders };
  if (editing === path) {
    patch.editing = null;
  }
  set(patch);
  if (editing && editing !== path) {
    // The open-edit guard skips a full list render, so drop this row in place.
    const item = folderItem(path);
    if (item) {
      item.remove();
    }
    el("folder-empty").hidden = folders.length > 0;
  }
  focusAfterRemove(index);
  await client.saveSettings({ folders }).catch(() => {});
}

async function saveEdit(path, form) {
  const pathInput = form.querySelector(".folder-edit-path");
  const nameInput = form.querySelector('input[name="nickname"]');
  const newPath = pathInput.value.trim();
  const nickname = nameInput.value.trim();
  const lastField = form.dataset.lastField || "path";

  if (!newPath) {
    showEditError(form, "path", PATH_EMPTY_MESSAGE);
    return;
  }
  if (nicknameLength(nickname) > MAX_NICKNAME_LENGTH) {
    showEditError(form, "nickname", MAX_NICKNAME_MESSAGE);
    return;
  }
  if (!state.folders.some((entry) => entry.path === path)) {
    return;
  }

  const pathChanged = newPath !== path;
  let listing = null;
  let resolved = path;

  if (pathChanged) {
    try {
      listing = await client.folder(newPath);
    } catch (error) {
      if (!form.isConnected || state.editing !== path) {
        set({ error: folderErrorMessage(error) });
        return;
      }
      showEditError(form, "path", folderErrorMessage(error));
      return;
    }
    const duplicate = state.folders.find(
      (entry) => entry.path === listing.root && entry.path !== path
    );
    if (duplicate) {
      if (!form.isConnected || state.editing !== path) {
        set({ error: duplicateMessage(duplicate.name) });
        return;
      }
      showEditError(form, "path", duplicateMessage(duplicate.name));
      return;
    }
    resolved = listing.root;
  }

  if (!form.isConnected || state.editing !== path) {
    return;
  }

  const name = nickname || folderName(resolved);
  const folders = state.folders.map((entry) =>
    entry.path === path ? { path: resolved, name } : entry
  );

  try {
    await client.saveSettings({ folders });
  } catch (error) {
    const field = error.message === "Invalid folder nickname" ? "nickname" : lastField;
    if (!form.isConnected || state.editing !== path) {
      set({ error: saveErrorMessage(error) });
      return;
    }
    showEditError(form, field, saveErrorMessage(error));
    return;
  }

  if (pathChanged && state.root === path) {
    const stillListed = listing.tools.some((tool) => tool.rel === state.selected);
    set({
      folders,
      editing: null,
      root: listing.root,
      token: listing.token,
      tools: listing.tools,
      truncated: listing.truncated,
      filter: "",
      active: 0,
      selected: stillListed ? state.selected : null,
      toolUrl: stillListed ? state.toolUrl : null,
    });
    el("filter-input").value = "";
  } else {
    set({ folders, editing: null });
  }

  if (state.root === resolved) {
    el("folder-input").value = resolved;
  }
  focusEditButton(resolved);
}

function focusActive() {
  const item = el("tool-list").querySelectorAll(".tool-row")[state.active];
  if (item) {
    item.focus();
  }
}

function wireEvents() {
  el("folder-form").addEventListener("submit", async (event) => {
    event.preventDefault();
    if (state.folders.length >= MAX_SAVED_FOLDERS) {
      return;
    }
    if (state.editing) {
      set({ editing: null });
    }
    const result = await scan(
      el("folder-input").value,
      el("folder-name-input").value,
      { checkDuplicate: true }
    );
    if (!result.ok) {
      showFieldError(result.field, result.message);
      return;
    }
    el("scan-button").focus();
  });

  for (const id of ["folder-input", "folder-name-input"]) {
    el(id).addEventListener("input", () => {
      clearFieldError();
      renderBar(state);
    });
  }

  el("folder-list").addEventListener("click", async (event) => {
    const edit = event.target.closest(".folder-edit");
    if (edit) {
      openEdit(edit.dataset.path);
      return;
    }
    const remove = event.target.closest(".folder-remove");
    if (remove) {
      await removeFolder(remove.dataset.path);
      return;
    }
    const cancel = event.target.closest(".folder-edit-cancel");
    if (cancel) {
      cancelEdit(cancel.closest(".folder-item").dataset.path);
      return;
    }
    const row = event.target.closest(".folder-row");
    if (row) {
      const result = await scan(row.dataset.path, "", { fromRow: true });
      if (!result.ok) {
        set({ error: result.message });
      }
    }
  });

  el("folder-list").addEventListener("submit", (event) => {
    const form = event.target.closest(".folder-edit-form");
    if (!form) {
      return;
    }
    event.preventDefault();
    saveEdit(form.closest(".folder-item").dataset.path, form);
  });

  el("folder-list").addEventListener("input", (event) => {
    const form = event.target.closest(".folder-edit-form");
    if (!form) {
      return;
    }
    form.dataset.lastField = event.target.name;
    clearEditError(form);
  });

  el("folder-list").addEventListener("keydown", (event) => {
    if (event.key !== "Escape") {
      return;
    }
    const form = event.target.closest(".folder-edit-form");
    if (!form) {
      return;
    }
    event.preventDefault();
    cancelEdit(form.closest(".folder-item").dataset.path);
  });

  el("sort-select").addEventListener("change", (event) => {
    applySort(event.target.value);
  });

  el("filter-input").addEventListener("input", (event) => {
    set({ filter: event.target.value, active: 0 });
  });

  el("filter-input").addEventListener("keydown", (event) => {
    if (event.key === "Escape") {
      event.target.value = "";
      set({ filter: "", active: 0 });
    }
    if (event.key === "Enter") {
      const first = visibleTools(state)[0];
      if (first) {
        selectTool(first.rel);
      }
    }
  });

  el("tool-list").addEventListener("click", (event) => {
    const row = event.target.closest(".tool-row");
    if (row && row.dataset.rel) {
      selectTool(row.dataset.rel);
    }
  });

  el("tool-list").addEventListener("keydown", (event) => {
    const items = visibleTools(state);
    if (items.length === 0) {
      return;
    }
    let index = state.active;
    switch (event.key) {
      case "ArrowDown":
        index = Math.min(index + 1, items.length - 1);
        break;
      case "ArrowUp":
        index = Math.max(index - 1, 0);
        break;
      case "Home":
        index = 0;
        break;
      case "End":
        index = items.length - 1;
        break;
      case "Enter":
      case " ":
        event.preventDefault();
        selectTool(items[Math.min(index, items.length - 1)].rel);
        return;
      default:
        return;
    }
    event.preventDefault();
    set({ active: index });
    focusActive();
  });

  el("copy-button").addEventListener("click", async () => {
    if (!state.selected) {
      return;
    }
    const full = `${state.root}/${state.selected}`;
    try {
      await navigator.clipboard.writeText(full);
      set({ notice: "Path copied.", error: null });
    } catch (error) {
      set({ error: "Could not copy the path." });
    }
  });

  el("rail-toggle").addEventListener("click", () => {
    applyRail(!railHidden());
  });

  const resizer = el("rail-resizer");
  let dragging = false;

  const stopDrag = (event) => {
    if (!dragging) {
      return;
    }
    dragging = false;
    document.body.classList.remove("resizing");
    if (resizer.hasPointerCapture(event.pointerId)) {
      resizer.releasePointerCapture(event.pointerId);
    }
  };

  resizer.addEventListener("pointerdown", (event) => {
    if (event.button !== 0) {
      return;
    }
    dragging = true;
    resizer.setPointerCapture(event.pointerId);
    document.body.classList.add("resizing");
  });

  resizer.addEventListener("pointermove", (event) => {
    if (!dragging) {
      return;
    }
    const left = document.querySelector(".rail").getBoundingClientRect().left;
    applyRailWidth(event.clientX - left);
  });

  resizer.addEventListener("pointerup", stopDrag);
  resizer.addEventListener("pointercancel", stopDrag);

  resizer.addEventListener("keydown", (event) => {
    if (event.key !== "ArrowLeft" && event.key !== "ArrowRight") {
      return;
    }
    event.preventDefault();
    const delta = event.key === "ArrowLeft" ? -RAIL_WIDTH_STEP : RAIL_WIDTH_STEP;
    applyRailWidth(railWidth() + delta);
  });

  el("fullscreen-button").addEventListener("click", async () => {
    const pane = document.querySelector(".pane");
    if (document.fullscreenElement) {
      await document.exitFullscreen();
      return;
    }
    try {
      await pane.requestFullscreen();
    } catch (error) {
      set({ error: "This browser refused full screen." });
    }
  });

  document.addEventListener("fullscreenchange", () => {
    el("fullscreen-button").textContent = document.fullscreenElement
      ? "Exit full screen"
      : "Full screen";
  });

  el("reload-button").addEventListener("click", () => {
    const frame = el("tool-frame");
    if (state.toolUrl) {
      frame.src = `${state.toolUrl}?reload=${Date.now()}`;
    }
  });

  document.addEventListener("keydown", (event) => {
    if (event.key !== "/" || isTextInput(event.target)) {
      return;
    }
    event.preventDefault();
    el("filter-input").focus();
  });
}

async function boot() {
  subscribe(renderAll);
  wireEvents();
  applyRail(railHidden());
  applyRailWidth(storedRailWidth() ?? RAIL_DEFAULT_WIDTH);
  set({ sort: storedSort() });
  renderAll(state);
  await loadRoots();
  await restore();
}

boot();
