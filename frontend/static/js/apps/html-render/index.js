import { probe } from "../../api.js";
import { createRails } from "../../rails.js";
import { get as storageGet, set as storageSet, remove as storageRemove } from "../../storage.js";
import { client, toolUrl } from "./client.js";
import { state, set, subscribe } from "./state.js";
import { renderAll, renderBar, renderRoots, visibleTools, tabLabel, el, MAX_SAVED_FOLDERS, MAX_NICKNAME_LENGTH, LIMIT_ERROR_OWNER, ADD_ERROR_OWNER, RELOAD_FILES_ID, DEFAULT_SORT, isSortMode, baseName, FOLDER_ICON_IDS } from "./ui.js";

const NO_TOOL_MESSAGE = "Last file is gone. Pick another.";
const ACTIVE_RAIL_KEY = "webtools:active-rail";
const DEFAULT_ACTIVE_RAIL = "manager";
const LEGACY_RAIL_KEYS = ["webtools:manager-hidden", "webtools:rail-hidden"];
const RAIL_WIDTH_KEY = "webtools:rail-width";
const NARROW_QUERY = "(max-width: 760px)";
const NARROW_INERT_SELECTOR = ".pane";
const NARROW_SCRIM_SELECTOR = "#rail-scrim";
const ACCOUNT_MENU_SELECTOR = "[data-user-menu] .menu";
const SORT_STORAGE_KEY = "webtools:file-sort";
const WIDTH_STEP = 16;
const REMOVED_FOLDER_NOTICE = "Folder removed. Choose another folder to list its files.";
const SINGLE_CLICK_DETAIL = 1;
const NARROW_TAP_GUARD_MS = 350;
const MOVE_FAILED_MESSAGE = "Could not save the tab order. Try again.";
const TABS_MIME = "application/x-webtools-tabs";
const TEXT_MIME = "text/plain";
const DRAGGING_CLASS = "dragging";
const DRAG_SOURCE_CLASS = "drag-source";
const DROP_BEFORE_CLASS = "drop-before";
const DROP_AFTER_CLASS = "drop-after";
const TAB_SELECTOR = ".edge-tab";
const TAB_WRAP_SELECTOR = ".edge-tab-wrap";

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
      close: ".sidebar-close",
      showTitle: "Show the folder manager",
      hideTitle: "Hide the folder manager",
    },
    {
      name: "files",
      panel: "#tool-rail",
      toggle: null,
      close: ".sidebar-close",
      showTitle: "Show the file list",
      hideTitle: "Hide the file list",
    },
  ],
  resizer: "#rail-resizer",
  cssVar: "--rail-w",
  width: { step: WIDTH_STEP },
  storage: { active: ACTIVE_RAIL_KEY, width: RAIL_WIDTH_KEY },
  default: DEFAULT_ACTIVE_RAIL,
  narrow: {
    query: NARROW_QUERY,
    inert: NARROW_INERT_SELECTOR,
    scrim: NARROW_SCRIM_SELECTOR,
  },
});

let scanSeq = 0;
let tileTogglePath = null;
let draggedTabPath = null;
let narrowTileTapAt = 0;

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
  if (!managerOpen && railOpen) {
    return "files";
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
  const icon = existing ? existing.icon ?? null : null;
  return [{ path, name: label, icon }, ...folders.filter((entry) => entry.path !== path)];
}

function withTab(tabs, path) {
  return tabs.includes(path) ? tabs : [...tabs, path];
}

function normalisedFolders(folders) {
  const list = Array.isArray(folders) ? folders : [];
  return list.map((folder) => ({
    ...folder,
    icon: FOLDER_ICON_IDS.includes(folder.icon) ? folder.icon : null,
  }));
}

function normaliseTabs(tabs, folders) {
  if (!Array.isArray(tabs)) {
    return [];
  }
  const known = new Set(folders.map((folder) => folder.path));
  const seen = new Set();
  const result = [];
  for (const entry of tabs) {
    if (typeof entry !== "string" || !entry || seen.has(entry) || !known.has(entry)) {
      continue;
    }
    seen.add(entry);
    result.push(entry);
  }
  return result;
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
  const trimmed = path.trim();
  if (!trimmed) {
    return { field: "path", message: PATH_EMPTY_MESSAGE };
  }
  const nickname = name.trim();
  if (nicknameLength(nickname) > MAX_NICKNAME_LENGTH) {
    return { field: "nickname", message: MAX_NICKNAME_MESSAGE };
  }

  const seq = (scanSeq += 1);
  set({ scanning: true, error: null, notice: null, editing: null });

  try {
    const listing = await client.folder(trimmed);
    if (seq !== scanSeq) {
      return { ok: false, stale: true };
    }
    if (options.checkDuplicate) {
      const duplicate = state.folders.find((entry) => entry.path === listing.root);
      if (duplicate) {
        set({ scanning: false });
        return { field: "path", message: duplicateMessage(duplicate.name) };
      }
    }

    const folders = withFolder(state.folders, listing.root, name);
    const tabs = withTab(state.tabs, listing.root);
    const settings = { root: listing.root, folders, tabs };
    // Persist the root before adopting the listing so the tool token matches
    // the root the server serves tools from.
    try {
      await client.saveSettings(settings);
    } catch (error) {
      if (seq !== scanSeq) {
        return { ok: false, stale: true };
      }
      set({ scanning: false });
      const field = error.message === "Invalid folder nickname" ? "nickname" : "path";
      return { field, message: saveErrorMessage(error) };
    }
    if (seq !== scanSeq) {
      return { ok: false, stale: true };
    }
    clearFieldError();
    el("folder-input").value = listing.root;
    el("folder-name-input").value = "";
    // A close or reorder can land while the write is in flight: adopt the
    // current list, not the snapshot taken before the await.
    adoptListing(listing, { folders, tabs: withTab(state.tabs, listing.root) });
    clearFilter();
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

async function openTab(path) {
  const seq = (scanSeq += 1);
  set({ scanning: true, error: null, notice: null });

  let listing;
  try {
    listing = await client.folder(path);
  } catch (error) {
    if (seq !== scanSeq) {
      return { ok: false, stale: true };
    }
    set({ scanning: false, error: folderErrorMessage(error) });
    return { ok: false };
  }

  if (seq !== scanSeq) {
    return { ok: false, stale: true };
  }
  if (!state.folders.some((folder) => folder.path === listing.root)) {
    set({ scanning: false, error: SAVED_FOLDER_GONE_MESSAGE });
    return { ok: false };
  }

  const tabs = withTab(state.tabs, listing.root);
  const settings = { root: listing.root, tabs, last_tool: null };
  // Persist the root before adopting the listing so the tool token matches the
  // root the server serves tools from.
  try {
    await client.saveSettings(settings);
  } catch (error) {
    if (seq !== scanSeq) {
      return { ok: false, stale: true };
    }
    set({ scanning: false, error: saveErrorMessage(error) });
    return { ok: false };
  }
  if (seq !== scanSeq) {
    return { ok: false, stale: true };
  }

  // A reorder can land while the write is in flight: adopt the current list,
  // not the snapshot taken before the await.
  const adoptedTabs = withTab(state.tabs, listing.root);
  clearFilter({
    root: listing.root,
    token: listing.token,
    tools: listing.tools,
    truncated: listing.truncated,
    selected: null,
    toolUrl: null,
    active: 0,
    scanning: false,
    tabs: adoptedTabs,
  });
  return { ok: true };
}

function edgeTab(path) {
  return Array.from(el("edge-tabs").querySelectorAll(".edge-tab"))
    .find((tile) => tile.dataset.path === path) || null;
}

function focusTab(path) {
  focusVisible([edgeTab(path), el("filter-input")]);
}

async function openFromRow(path) {
  const result = await openTab(path);
  if (!result.ok) {
    return;
  }
  rails.open("files");
  focusTab(state.root);
}

function focusTabAt(index) {
  const tiles = el("edge-tabs").querySelectorAll(".edge-tab");
  const tile = tiles[index] ?? tiles[tiles.length - 1];
  if (tile) {
    tile.focus();
  } else {
    focusVisible([el("manager-toggle")]);
  }
}

function reorderTabs(tabs, from, to) {
  const next = [...tabs];
  const [moved] = next.splice(from, 1);
  next.splice(to, 0, moved);
  return next;
}

async function moveTab(path, to) {
  const from = state.tabs.indexOf(path);
  if (from < 0 || to < 0 || to >= state.tabs.length || to === from) {
    return;
  }
  const name = tabLabel(state, path);
  const previous = state.tabs;
  const next = reorderTabs(previous, from, to);
  set({ tabs: next, error: null, notice: null });
  const movedTile = edgeTab(path);
  if (movedTile) {
    movedTile.scrollIntoView({ block: "nearest", inline: "nearest" });
  }
  try {
    await client.saveSettings({ root: state.root, tabs: next });
    if (state.tabs === next) {
      set({ notice: `Moved ${name} to position ${to + 1} of ${next.length}.` });
    }
  } catch (error) {
    if (state.tabs === next) {
      set({ tabs: previous, error: MOVE_FAILED_MESSAGE });
    } else {
      set({ error: MOVE_FAILED_MESSAGE });
    }
  }
}

function hasTabPayload(event) {
  const transfer = event.dataTransfer;
  return Boolean(transfer && Array.from(transfer.types).includes(TABS_MIME));
}

function clearTabMarkers(group) {
  for (const wrap of group.querySelectorAll(TAB_WRAP_SELECTOR)) {
    wrap.classList.remove(DROP_BEFORE_CLASS, DROP_AFTER_CLASS);
  }
}

function markTabDrop(group, index) {
  clearTabMarkers(group);
  const wraps = Array.from(group.querySelectorAll(TAB_WRAP_SELECTOR));
  if (wraps.length === 0) {
    return;
  }
  if (index < wraps.length) {
    wraps[index].classList.add(DROP_BEFORE_CLASS);
  } else {
    wraps[wraps.length - 1].classList.add(DROP_AFTER_CLASS);
  }
}

function tabDropIndex(group, clientX, clientY) {
  const wraps = Array.from(group.querySelectorAll(TAB_WRAP_SELECTOR));
  if (wraps.length === 0) {
    return 0;
  }
  const horizontal = getComputedStyle(group).flexDirection === "row";
  const point = horizontal ? clientX : clientY;

  for (let index = 0; index < wraps.length; index += 1) {
    const rect = wraps[index].getBoundingClientRect();
    const inside =
      clientX >= rect.left &&
      clientX <= rect.right &&
      clientY >= rect.top &&
      clientY <= rect.bottom;
    if (inside) {
      const midpoint = horizontal
        ? rect.left + rect.width / 2
        : rect.top + rect.height / 2;
      return point < midpoint ? index : index + 1;
    }
  }

  const first = wraps[0].getBoundingClientRect();
  const firstStart = horizontal ? first.left : first.top;
  if (point < firstStart) {
    return 0;
  }
  const last = wraps[wraps.length - 1].getBoundingClientRect();
  const lastEnd = horizontal ? last.right : last.bottom;
  if (point > lastEnd) {
    return wraps.length;
  }

  let nearest = 0;
  let distance = Infinity;
  wraps.forEach((wrap, index) => {
    const rect = wrap.getBoundingClientRect();
    const dx = clientX - (rect.left + rect.width / 2);
    const dy = clientY - (rect.top + rect.height / 2);
    const squared = dx * dx + dy * dy;
    if (squared < distance) {
      distance = squared;
      nearest = index;
    }
  });

  const rect = wraps[nearest].getBoundingClientRect();
  const midpoint = horizontal
    ? rect.left + rect.width / 2
    : rect.top + rect.height / 2;
  return point < midpoint ? nearest : nearest + 1;
}

function cleanupTabDrag() {
  const group = el("edge-tabs");
  document.body.classList.remove(DRAGGING_CLASS);
  for (const wrap of group.querySelectorAll(`.${DRAG_SOURCE_CLASS}`)) {
    wrap.classList.remove(DRAG_SOURCE_CLASS);
  }
  clearTabMarkers(group);
  draggedTabPath = null;
}

async function closeTab(path) {
  const index = state.tabs.indexOf(path);
  if (index < 0) {
    return;
  }
  const tabs = state.tabs.filter((tab) => tab !== path);

  if (path !== state.root) {
    set({ tabs });
    focusTabAt(index);
    try {
      await client.saveSettings({ tabs });
    } catch (error) {
      set({ error: saveErrorMessage(error) });
    }
    return;
  }

  scanSeq += 1;
  const next = tabs[index] ?? tabs[index - 1] ?? null;
  if (next) {
    set({ tabs });
    focusTabAt(index);
    const result = await openTab(next);
    if (!result.ok && !result.stale) {
      clearFilter({
        root: null,
        token: null,
        tools: [],
        truncated: false,
        selected: null,
        toolUrl: null,
        active: 0,
        scanning: false,
      });
      try {
        await client.saveSettings({ root: null, tabs, last_tool: null });
      } catch (error) {
        set({ error: saveErrorMessage(error) });
      }
    }
    return;
  }

  clearFilter({
    tabs: [],
    root: null,
    token: null,
    tools: [],
    truncated: false,
    selected: null,
    toolUrl: null,
    active: 0,
    scanning: false,
    error: null,
    notice: null,
  });
  focusVisible([el("manager-toggle")]);
  try {
    await client.saveSettings({ root: null, tabs: [] });
  } catch (error) {
    set({ error: saveErrorMessage(error) });
  }
}

async function selectTool(rel, options = {}) {
  const persist = options.persist !== false;
  const index = visibleTools(state).findIndex((tool) => tool.rel === rel);
  if (index >= 0) {
    set({ active: index });
  }
  if (state.selected === rel && state.toolUrl) {
    if (persist && rails.isNarrow()) {
      rails.open("none");
      el("tool-frame").focus();
    }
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
  if (persist && rails.isNarrow()) {
    rails.open("none");
    el("tool-frame").focus();
  }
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
  const folders = normalisedFolders(settings.folders);
  set({ folders, tabs: normaliseTabs(settings.tabs, folders) });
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
  const nextFolders = knownRoot ? state.folders : withFolder(state.folders, listing.root);
  const hadRootTab = state.tabs.includes(listing.root);
  const tabs = withTab(state.tabs, listing.root);
  set({
    ...listingPatch(listing),
    restoring: false,
    scanning: false,
    folders: nextFolders,
    tabs,
    active: 0,
  });
  const write = {};
  if (!knownRoot) {
    write.folders = nextFolders;
  }
  if (!hadRootTab) {
    write.tabs = tabs;
  }
  if (Object.keys(write).length > 0) {
    await client.saveSettings(write).catch(() => {});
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
  scanSeq += 1;
  const index = state.folders.findIndex((entry) => entry.path === path);
  const folders = state.folders.filter((entry) => entry.path !== path);
  const tabs = state.tabs.filter((tab) => tab !== path);
  const editing = state.editing;
  const openFolder = state.root === path;
  const patch = { folders, tabs, scanning: false };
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
      error: null,
      notice: REMOVED_FOLDER_NOTICE,
    });
  }
  set(patch);
  if (openFolder) {
    clearFilter();
  }
  focusAfterRemove(index);
  const settings = openFolder ? { root: null, folders, tabs } : { folders, tabs };
  try {
    await client.saveSettings(settings);
  } catch (error) {
    set({ error: saveErrorMessage(error) });
  }
}

async function saveEdit(path, form) {
  const pathInput = form.querySelector(".folder-edit-path");
  const nameInput = form.querySelector('input[name="nickname"]');
  const iconInput = form.querySelector('input[name="icon"]:checked');
  const newPath = pathInput.value.trim();
  const nickname = nameInput.value.trim();
  const iconValue = iconInput ? iconInput.value : "";
  const icon = FOLDER_ICON_IDS.includes(iconValue) ? iconValue : null;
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
    entry.path === path ? { path: resolved, name, icon } : entry
  );
  const tabs = pathChanged
    ? state.tabs.map((tab) => (tab === path ? resolved : tab))
    : state.tabs;
  const activePathChanged = pathChanged && state.root === path;
  const settings = { folders };
  if (pathChanged) {
    settings.tabs = tabs;
  }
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
    set({ ...adopted, folders, tabs, editing: null, active: 0 });
    clearFilter();
  } else {
    set({ folders, tabs, editing: null });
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
    focusTab(state.root);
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
    const open = event.target.closest(".folder-open");
    if (open) {
      await openFromRow(open.dataset.path);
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
    if (event.target.name !== "path" && event.target.name !== "nickname") {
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
    event.stopPropagation();
    cancelEdit(form.closest(".folder-item").dataset.path);
  });

  el("edge-tabs").addEventListener("click", async (event) => {
    if (draggedTabPath !== null) {
      return;
    }
    const close = event.target.closest(".edge-tab-close");
    if (close) {
      closeTab(close.dataset.path);
      return;
    }
    const tile = event.target.closest(".edge-tab");
    if (!tile) {
      return;
    }
    const path = tile.dataset.path;
    if (rails.isNarrow()) {
      if (event.detail > SINGLE_CLICK_DETAIL) {
        return;
      }
      if (
        event.detail === SINGLE_CLICK_DETAIL
        && Date.now() - narrowTileTapAt < NARROW_TAP_GUARD_MS
      ) {
        return;
      }
      if (event.detail === SINGLE_CLICK_DETAIL) {
        narrowTileTapAt = Date.now();
      }
    }
    if (path !== state.root) {
      tileTogglePath = null;
      tile.focus();
      const result = await openTab(path);
      if (result.ok) {
        rails.open("files");
      }
      return;
    }
    if (document.body.dataset.activeRail === "files") {
      if (rails.isNarrow()) {
        tileTogglePath = null;
        rails.open("none");
        return;
      }
      tileTogglePath = event.detail === SINGLE_CLICK_DETAIL ? path : tileTogglePath;
      return;
    }
    tileTogglePath = null;
    rails.open("files");
  });

  el("edge-tabs").addEventListener("dblclick", (event) => {
    if (draggedTabPath !== null || rails.isNarrow()) {
      return;
    }
    const tile = event.target.closest(".edge-tab");
    if (!tile) {
      return;
    }
    const armed = tileTogglePath === tile.dataset.path;
    tileTogglePath = null;
    if (!armed || tile.dataset.path !== state.root) {
      return;
    }
    if (document.body.dataset.activeRail === "files") {
      rails.open("none");
    }
  });

  el("edge-tabs").addEventListener("dragstart", (event) => {
    const target = event.target;
    const tile = target instanceof Element ? target.closest(TAB_SELECTOR) : null;
    if (!tile || !tile.dataset.path) {
      event.preventDefault();
      return;
    }
    const transfer = event.dataTransfer;
    if (!transfer) {
      return;
    }
    const path = tile.dataset.path;
    draggedTabPath = path;
    transfer.effectAllowed = "move";
    transfer.setData(TABS_MIME, JSON.stringify([path]));
    transfer.setData(TEXT_MIME, path);
    const wrap = tile.closest(TAB_WRAP_SELECTOR);
    if (wrap) {
      wrap.classList.add(DRAG_SOURCE_CLASS);
    }
    document.body.classList.add(DRAGGING_CLASS);
  });

  el("edge-tabs").addEventListener("dragover", (event) => {
    if (!hasTabPayload(event)) {
      return;
    }
    event.preventDefault();
    if (event.dataTransfer) {
      event.dataTransfer.dropEffect = "move";
    }
    const group = el("edge-tabs");
    markTabDrop(group, tabDropIndex(group, event.clientX, event.clientY));
  });

  el("edge-tabs").addEventListener("drop", (event) => {
    if (!hasTabPayload(event)) {
      return;
    }
    event.preventDefault();
    const path = draggedTabPath;
    const group = el("edge-tabs");
    const index = tabDropIndex(group, event.clientX, event.clientY);
    cleanupTabDrag();
    if (!path) {
      return;
    }
    const from = state.tabs.indexOf(path);
    if (from < 0) {
      return;
    }
    const to = index > from ? index - 1 : index;
    if (to === from) {
      return;
    }
    moveTab(path, to);
  });

  el("edge-tabs").addEventListener("dragend", cleanupTabDrag);
  window.addEventListener("dragend", cleanupTabDrag);

  el("edge-tabs").addEventListener("keydown", (event) => {
    const target = event.target;
    if (!(target instanceof Element) || !target.classList.contains("edge-tab")) {
      return;
    }
    if (event.altKey && (event.key === "ArrowUp" || event.key === "ArrowDown")) {
      if (event.ctrlKey || event.metaKey || event.shiftKey) {
        return;
      }
      event.preventDefault();
      if (event.repeat) {
        return;
      }
      const path = target.dataset.path;
      const from = state.tabs.indexOf(path);
      if (from < 0) {
        return;
      }
      const to = event.key === "ArrowUp" ? from - 1 : from + 1;
      if (to < 0 || to >= state.tabs.length) {
        return;
      }
      moveTab(path, to);
      return;
    }
    if (event.key !== "Backspace" && event.key !== "Delete") {
      return;
    }
    if (event.ctrlKey || event.metaKey || event.altKey || event.shiftKey || event.repeat) {
      return;
    }
    event.preventDefault();
    closeTab(target.dataset.path);
  });

  el(RELOAD_FILES_ID).addEventListener("click", reloadFiles);

  el("sort-select").addEventListener("change", (event) => {
    applySort(event.target.value);
  });

  el("filter-input").addEventListener("input", (event) => {
    set({ filter: event.target.value, active: 0 });
  });

  el("filter-input").addEventListener("keydown", (event) => {
    if (event.key === "Escape" && event.target.value !== "") {
      event.preventDefault();
      event.stopPropagation();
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

  el("rail-scrim").addEventListener("click", () => {
    if (document.body.dataset.activeRail === "none") {
      return;
    }
    rails.open("none");
    el("manager-toggle").focus();
  });

  document.addEventListener("keydown", (event) => {
    if (event.key !== "Escape") {
      return;
    }
    if (!rails.isNarrow() || document.body.dataset.activeRail === "none") {
      return;
    }
    if (event.defaultPrevented || draggedTabPath !== null) {
      return;
    }
    if (document.querySelector("dialog[open]")) {
      return;
    }
    const accountMenu = document.querySelector(ACCOUNT_MENU_SELECTOR);
    if (accountMenu && !accountMenu.hidden) {
      return;
    }
    event.preventDefault();
    rails.open("none");
    el("manager-toggle").focus();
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
