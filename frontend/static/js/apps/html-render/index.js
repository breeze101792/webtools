import { probe } from "../../api.js";
import { createRails } from "../../rails.js";
import { get as storageGet, set as storageSet, remove as storageRemove } from "../../storage.js";
import { client, toolUrl } from "./client.js";
import { state, set, subscribe } from "./state.js";
import { renderAll, renderBar, renderRoots, visibleTools, el, MAX_SAVED_FOLDERS, MAX_NICKNAME_LENGTH, LIMIT_ERROR_OWNER, ADD_ERROR_OWNER, RELOAD_FILES_ID, DEFAULT_SORT, isSortMode, baseName } from "./ui.js";

const NO_TOOL_MESSAGE = "Last file is gone. Pick another.";
const ACTIVE_RAIL_KEY = "webtools:active-rail";
const DEFAULT_ACTIVE_RAIL = "files";
const LEGACY_RAIL_KEYS = ["webtools:manager-hidden", "webtools:rail-hidden"];
const RAIL_WIDTH_KEY = "webtools:rail-width";
const SORT_STORAGE_KEY = "webtools:file-sort";
const WIDTH_STEP = 16;
const REMOVED_FOLDER_NOTICE = "Folder removed. Choose another folder to list its files.";

const MAX_NICKNAME_MESSAGE = `Keep the nickname to ${MAX_NICKNAME_LENGTH} characters or fewer.`;
const PATH_EMPTY_MESSAGE = "Enter a folder path.";
const PATH_MISSING_MESSAGE = "There is no folder at that path.";
const PATH_IS_FILE_MESSAGE = "That path is a file, not a folder.";
const PATH_OUTSIDE_MESSAGE = "That path is outside the allowed roots.";
const FOLDER_CHECK_FAILED_MESSAGE = "Could not check that folder. Try again.";
const SAVE_FAILED_MESSAGE = "Could not save this folder. Try again.";
const SAVED_FOLDER_GONE_MESSAGE = "That folder is no longer saved.";
const DUPLICATE_FOLDER_PREFIX = "That folder is already saved as ";
const FOLDER_ERROR_MESSAGES = new Map([
  ["Folder does not exist", PATH_MISSING_MESSAGE],
  ["Not a directory", PATH_IS_FILE_MESSAGE],
  ["Folder is not a directory", PATH_IS_FILE_MESSAGE],
  ["Path is outside the allowed roots", PATH_OUTSIDE_MESSAGE],
  ["Invalid folder nickname", MAX_NICKNAME_MESSAGE],
]);

const rails = createRails({
  rails: [
    {
      name: "manager",
      panel: "#folder-manager",
      toggle: "#manager-toggle",
      showTitle: "Show the folder manager",
      hideTitle: "Hide the folder manager",
    },
    {
      name: "files",
      panel: "#tool-rail",
      toggle: "#rail-toggle",
      showTitle: "Show the file list",
      hideTitle: "Hide the file list",
    },
  ],
  resizer: "#rail-resizer",
  cssVar: "--rail-w",
  width: { step: WIDTH_STEP },
  storage: { active: ACTIVE_RAIL_KEY, width: RAIL_WIDTH_KEY },
  default: DEFAULT_ACTIVE_RAIL,
});

let scanSeq = 0;

// One-shot migration of the retired pair of rail flags. The read and the key
// names are app history, so they stay here; rails.js only knows the new key.
function legacyRailValue(managerHidden, railHidden) {
  const managerOpen = managerHidden !== "1";
  const railOpen = railHidden !== "1";
  if (managerOpen && !railOpen) {
    return "manager";
  }
  if (!managerOpen && !railOpen) {
    return "none";
  }
  return DEFAULT_ACTIVE_RAIL;
}

function migrateLegacyRails() {
  const stored = storageGet(ACTIVE_RAIL_KEY);
  const managerHidden = storageGet(LEGACY_RAIL_KEYS[0]);
  const railHidden = storageGet(LEGACY_RAIL_KEYS[1]);
  if (stored === null && (managerHidden !== null || railHidden !== null)) {
    storageSet(ACTIVE_RAIL_KEY, legacyRailValue(managerHidden, railHidden));
  }
  for (const key of LEGACY_RAIL_KEYS) {
    storageRemove(key);
  }
}

function storedSort() {
  const value = storageGet(SORT_STORAGE_KEY);
  return isSortMode(value) ? value : DEFAULT_SORT;
}

function applySort(mode) {
  const sort = isSortMode(mode) ? mode : DEFAULT_SORT;
  set({ sort, active: 0 });
  storageSet(SORT_STORAGE_KEY, sort);
}

// Count code points, matching Python len() on the server.
function nicknameLength(text) {
  return [...text].length;
}

function withFolder(folders, path, name) {
  const existing = folders.find((entry) => entry.path === path);
  const label = (name || "").trim() || (existing && existing.name) || baseName(path);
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

function focusEditButton(path) {
  const button = editButton(path);
  if (button) {
    button.focus();
  }
}

function focusVisible(nodes) {
  for (const node of nodes) {
    if (node && !node.disabled && node.offsetParent !== null) {
      node.focus();
      return;
    }
  }
}

function focusAfterRemove(index) {
  const buttons = el("folder-list").querySelectorAll(".folder-edit");
  focusVisible([
    buttons[index],
    buttons[index - 1],
    el("folder-input"),
    el("manager-toggle"),
  ]);
}

// The one writer of the filter input's value and its state field.
function clearFilter(extra = {}) {
  el("filter-input").value = "";
  set({ filter: "", ...extra });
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

// The listing half of a scan. A surviving selection keeps its rel but takes the
// new token, so the iframe loads the open folder's copy, not the old one's.
function listingPatch(listing) {
  const keepSelection = listing.tools.some((tool) => tool.rel === state.selected);
  return {
    root: listing.root,
    token: listing.token,
    tools: listing.tools,
    truncated: listing.truncated,
    selected: keepSelection ? state.selected : null,
    toolUrl: keepSelection ? toolUrl(listing.token, state.selected) : null,
  };
}

function adoptListing(listing, extra = {}) {
  set({ ...listingPatch(listing), scanning: false, active: 0, ...extra });
}

async function scan(path, name = "", options = {}) {
  const fromSelect = options.fromSelect === true;
  const trimmed = path.trim();
  if (!trimmed) {
    return { field: "path", message: PATH_EMPTY_MESSAGE };
  }
  const nickname = name.trim();
  if (!fromSelect && nicknameLength(nickname) > MAX_NICKNAME_LENGTH) {
    return { field: "nickname", message: MAX_NICKNAME_MESSAGE };
  }

  const seq = (scanSeq += 1);
  const start = { scanning: true, error: null, notice: null };
  if (!fromSelect) {
    start.editing = null;
  }
  set(start);

  try {
    const listing = await client.folder(trimmed);
    if (seq !== scanSeq) {
      return { ok: false, stale: true };
    }
    if (fromSelect && !state.folders.some((entry) => entry.path === listing.root)) {
      set({ scanning: false });
      return { ok: false, message: SAVED_FOLDER_GONE_MESSAGE };
    }
    if (options.checkDuplicate) {
      const duplicate = state.folders.find((entry) => entry.path === listing.root);
      if (duplicate) {
        set({ scanning: false });
        return { field: "path", message: duplicateMessage(duplicate.name) };
      }
    }

    const extra = {};
    if (!fromSelect) {
      extra.folders = withFolder(state.folders, listing.root, name);
      clearFieldError();
      el("folder-input").value = listing.root;
      el("folder-name-input").value = "";
    }
    adoptListing(listing, extra);
    clearFilter();
    const settings = fromSelect
      ? { root: listing.root }
      : { root: listing.root, folders: extra.folders };
    await client.saveSettings(settings).catch(() => {});
    return { ok: true };
  } catch (error) {
    if (seq !== scanSeq) {
      return { ok: false, stale: true };
    }
    set({ scanning: false });
    return { field: "path", message: folderErrorMessage(error) };
  }
}

async function reloadFiles() {
  const root = state.root;
  if (!root || state.scanning) {
    return;
  }

  const seq = (scanSeq += 1);
  set({ scanning: true, error: null, notice: null });

  let listing;
  try {
    listing = await client.folder(root);
  } catch (error) {
    if (seq !== scanSeq) {
      return;
    }
    set({ scanning: false, error: folderErrorMessage(error) });
    return;
  }

  if (seq !== scanSeq) {
    return;
  }
  if (state.root !== root) {
    set({ scanning: false });
    return;
  }

  const patch = { ...listingPatch(listing), scanning: false };
  const shown = visibleTools({ ...state, ...patch });
  patch.active = Math.min(state.active, Math.max(shown.length - 1, 0));
  set(patch);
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

  const token = state.token;
  const url = toolUrl(token, rel);
  set({ selected: rel, toolUrl: null, error: null, notice: null });
  try {
    await probe(url);
  } catch (error) {
    if (state.token !== token || state.selected !== rel) {
      return;
    }
    set({ error: `Could not load ${rel}: ${error.message}` });
    return;
  }

  if (state.token !== token || state.selected !== rel) {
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
  set({ folders: settings.folders || [] });
  if (!settings.root) {
    return;
  }

  const seq = (scanSeq += 1);
  set({
    root: settings.root,
    token: settings.token,
    restoring: true,
    scanning: true,
  });

  let listing;
  try {
    listing = await client.folder(settings.root);
  } catch (error) {
    if (seq !== scanSeq) {
      set({ restoring: false });
      return;
    }
    if (state.root !== settings.root) {
      set({ restoring: false, scanning: false });
      return;
    }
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

  if (seq !== scanSeq) {
    set({ restoring: false });
    return;
  }
  if (state.root !== settings.root) {
    // The open folder was deleted while the first scan was in flight; adopting
    // this listing would put it back.
    set({ restoring: false, scanning: false });
    return;
  }

  const knownRoot = state.folders.some((entry) => entry.path === listing.root);
  const folders = knownRoot ? state.folders : withFolder(state.folders, listing.root);
  set({
    ...listingPatch(listing),
    restoring: false,
    scanning: false,
    folders,
    active: 0,
  });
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
  const openFolder = state.root === path;
  const patch = { folders };
  if (editing === path) {
    patch.editing = null;
  }
  if (openFolder) {
    Object.assign(patch, {
      root: null,
      token: null,
      tools: [],
      truncated: false,
      selected: null,
      toolUrl: null,
      scanning: false,
      error: null,
      notice: REMOVED_FOLDER_NOTICE,
    });
  }
  set(patch);
  if (openFolder) {
    clearFilter();
  }
  focusAfterRemove(index);
  const settings = openFolder ? { root: null, folders } : { folders };
  try {
    await client.saveSettings(settings);
  } catch (error) {
    set({ error: saveErrorMessage(error) });
  }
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
  let adopted = null;
  let resolved = path;

  if (pathChanged) {
    let listing;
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
    adopted = listingPatch(listing);
  }

  if (!form.isConnected || state.editing !== path) {
    return;
  }

  const name = nickname || baseName(resolved);
  const folders = state.folders.map((entry) =>
    entry.path === path ? { path: resolved, name } : entry
  );
  const activePathChanged = pathChanged && state.root === path;
  const settings = { folders };
  if (activePathChanged) {
    settings.root = resolved;
    settings.last_tool = adopted.selected;
  }

  try {
    await client.saveSettings(settings);
  } catch (error) {
    const field = error.message === "Invalid folder nickname" ? "nickname" : lastField;
    if (!form.isConnected || state.editing !== path) {
      set({ error: saveErrorMessage(error) });
      return;
    }
    showEditError(form, field, saveErrorMessage(error));
    return;
  }

  if (!form.isConnected || state.editing !== path) {
    return;
  }

  if (activePathChanged) {
    set({ ...adopted, folders, editing: null, active: 0 });
    clearFilter();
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
      if (result.stale) {
        return;
      }
      showFieldError(result.field, result.message);
      return;
    }
    rails.open("files");
    focusVisible([el("folder-select"), el("rail-toggle")]);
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

  el("folder-select").addEventListener("change", async (event) => {
    const path = event.target.value;
    if (!path) {
      return;
    }
    const result = await scan(path, "", { fromSelect: true });
    if (!result.ok && !result.stale) {
      set({ error: result.message });
    }
  });

  el(RELOAD_FILES_ID).addEventListener("click", reloadFiles);

  el("sort-select").addEventListener("change", (event) => {
    applySort(event.target.value);
  });

  el("filter-input").addEventListener("input", (event) => {
    set({ filter: event.target.value, active: 0 });
  });

  el("filter-input").addEventListener("keydown", (event) => {
    if (event.key === "Escape") {
      clearFilter({ active: 0 });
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
    rails.open("files");
    el("filter-input").focus();
  });
}

async function boot() {
  subscribe(renderAll);
  wireEvents();
  migrateLegacyRails();
  rails.init();

  set({ sort: storedSort() });
  renderAll(state);
  await loadRoots();
  await restore();
}

boot();
