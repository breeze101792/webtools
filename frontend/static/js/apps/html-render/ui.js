const el = (id) => document.getElementById(id);

const SVG_NS = "http://www.w3.org/2000/svg";
const folderForm = el("folder-form");
export const MAX_SAVED_FOLDERS = Number(folderForm.dataset.maxFolders);
export const MAX_NICKNAME_LENGTH = Number(folderForm.dataset.maxNameLen);
export const LIMIT_ERROR_OWNER = "limit";
export const ADD_ERROR_OWNER = "field";
export const RELOAD_FILES_ID = "reload-files";
const FOLDER_LIMIT_MESSAGE = `You can save up to ${MAX_SAVED_FOLDERS} folders.`;
const PENCIL_PATHS = [
  "M3 13l.5-2.8 7.2-7.2 2.3 2.3-7.2 7.2z",
  "M9.7 3.9l2.3 2.3",
];
const TRASH_PATHS = [
  "M2.5 4h11",
  "M6.5 4V2.5h3V4",
  "M4 4l.7 9.5h6.6L12 4",
];
const CLOSE_PATHS = ["M4.5 4.5l7 7", "M11.5 4.5l-7 7"];
const FOLDER_ICONS = Object.freeze({
  code: ["M5.5 4 2 8l3.5 4", "M10.5 4 14 8l-3.5 4"],
  chip: [
    "M5 5h6v6H5z",
    "M6.5 5V3M9.5 5V3M6.5 13v-2M9.5 13v-2M5 6.5H3M5 9.5H3M13 6.5h-2M13 9.5h-2",
  ],
  book: [
    "M2.5 4.5h4.2L8 5.8l1.3-1.3h4.2v7.5H9.3L8 13.3l-1.3-1.3H2.5z",
    "M8 5.8v7.5",
  ],
  chart: ["M3 13h10", "M5.5 13V8.5", "M8 13V5.5", "M10.5 13V10"],
  doc: ["M4.5 2.5h4.5l3 3v8h-7.5z", "M9 2.5v3h3"],
  image: [
    "M2.5 3.5h11v9h-11z",
    "M6 6.2a1 1 0 1 1-2 0 1 1 0 0 1 2 0",
    "M3.5 11 6.5 8l2.5 2.2 1.8-1.5 2.2 2.3",
  ],
  folder: ["M2.5 4.5h4l1.5 2h5.5v6h-11z"],
  star: [
    "M8 2.5l1.7 3.5 3.8.5-2.8 2.7.7 3.8L8 11.2l-3.4 1.8.7-3.8L2.5 6.5l3.8-.5z",
  ],
  terminal: ["M3 5l3.2 3L3 11", "M8.5 11.5h4.5"],
  gear: [
    "M8 4.4a3.6 3.6 0 1 1 0 7.2a3.6 3.6 0 1 1 0-7.2",
    "M11.6 8h1.6M4.4 8H2.8M8 4.4V2.8M8 11.6v1.6M10.55 5.45 11.68 4.32M5.45 10.55 4.32 11.68M5.45 5.45 4.32 4.32M10.55 10.55 11.68 11.68",
  ],
  waveform: ["M1.5 10.5h2V5.5h4v5h4v-5h3"],
  bug: [
    "M8 5.5a2.6 2.6 0 0 1 2.6 2.6v1.3a2.6 2.6 0 0 1-5.2 0V8.1A2.6 2.6 0 0 1 8 5.5z",
    "M6.6 5.6 5.6 3.6M9.4 5.6l1-2",
    "M5.4 8.6H3.4M10.6 8.6h2M5.7 10.6 4 12M10.3 10.6 12 12",
  ],
  home: [
    "M2.5 7.6 8 3l5.5 4.6",
    "M4 7v6h8V7",
    "M6.5 13V9.8h3V13",
  ],
  clock: [
    "M8 3a5 5 0 1 1 0 10a5 5 0 1 1 0-10",
    "M8 5.2V8l2 1.2",
  ],
  wrench: [
    "M13.3 3.9 12.4 4.8 11.2 3.6 12.1 2.7A2.8 2.8 0 1 0 13.3 3.9z",
    "M8.8 7.2 3 13",
  ],
  database: [
    "M3 4.5a5 1.8 0 1 1 10 0a5 1.8 0 1 1-10 0",
    "M3 4.5v7c0 1 2.2 1.8 5 1.8s5-.8 5-1.8v-7",
    "M3 8c0 1 2.2 1.8 5 1.8s5-.8 5-1.8",
  ],
});
const FOLDER_ICON_LABELS = Object.freeze({
  code: "Code",
  chip: "Chip",
  book: "Book",
  chart: "Chart",
  doc: "Doc",
  image: "Image",
  folder: "Folder",
  star: "Star",
  terminal: "Terminal",
  gear: "Gear",
  waveform: "Waveform",
  bug: "Bug",
  home: "Home",
  clock: "Clock",
  wrench: "Wrench",
  database: "Database",
});
export const FOLDER_ICON_IDS = Object.freeze(Object.keys(FOLDER_ICONS));

export const SORT_MODES = Object.freeze({
  NAME: "name",
  TIME: "time",
  PATH: "path",
});
export const DEFAULT_SORT = SORT_MODES.NAME;

export function isSortMode(value) {
  return Object.values(SORT_MODES).includes(value);
}

function compareText(a, b) {
  return a.localeCompare(b, undefined, { numeric: true, sensitivity: "base" });
}

function sortTools(tools, mode) {
  const sorted = [...tools];
  if (mode === SORT_MODES.TIME) {
    sorted.sort((a, b) => b.mtime - a.mtime || compareText(a.rel, b.rel));
  } else if (mode === SORT_MODES.PATH) {
    sorted.sort((a, b) => compareText(a.rel, b.rel));
  } else {
    sorted.sort((a, b) => compareText(a.name, b.name) || compareText(a.rel, b.rel));
  }
  return sorted;
}

export function visibleTools(current) {
  const needle = current.filter.trim().toLowerCase();
  const tools = needle
    ? current.tools.filter((tool) => tool.rel.toLowerCase().includes(needle))
    : current.tools;
  return sortTools(tools, current.sort);
}

function renderRowLabel(item, rel) {
  const parts = rel.split("/");
  const base = parts.pop() || rel;
  const dir = parts.join("/");

  const name = document.createElement("span");
  name.className = "file-name";
  name.textContent = base;
  item.appendChild(name);

  if (dir) {
    const path = document.createElement("span");
    path.className = "file-path";
    path.textContent = ` (${dir})`;
    item.appendChild(path);
  }
}

export function baseName(path) {
  return path.split("/").filter(Boolean).pop() || path;
}

function icon(paths, options = {}) {
  const className = options.className || "folder-icon";
  const svg = document.createElementNS(SVG_NS, "svg");
  svg.setAttribute("class", className);
  svg.setAttribute("viewBox", "0 0 16 16");
  if (options.size) {
    svg.setAttribute("width", String(options.size));
    svg.setAttribute("height", String(options.size));
  }
  svg.setAttribute("aria-hidden", "true");
  svg.setAttribute("focusable", "false");
  for (const data of paths) {
    const path = document.createElementNS(SVG_NS, "path");
    path.setAttribute("d", data);
    svg.appendChild(path);
  }
  return svg;
}

function letterFor(label) {
  return (Array.from(label || "")[0] || "").toUpperCase();
}

function folderEntry(current, path) {
  return current.folders.find((folder) => folder.path === path) || null;
}

export function tabLabel(current, path) {
  const folder = folderEntry(current, path);
  return (folder && folder.name) || baseName(path);
}

function tabIconId(current, path) {
  const folder = folderEntry(current, path);
  return folder && FOLDER_ICON_IDS.includes(folder.icon) ? folder.icon : null;
}

function renderBar(current) {
  const restoring = current.restoring;
  const atLimit = current.folders.length >= MAX_SAVED_FOLDERS;

  el("folder-input").disabled = restoring;
  el("folder-name-input").disabled = restoring;
  el("scan-button").disabled = restoring || current.scanning || atLimit;
  const reload = el(RELOAD_FILES_ID);
  reload.disabled = !current.root || restoring;
  if (current.scanning) {
    reload.setAttribute("aria-disabled", "true");
  } else {
    reload.removeAttribute("aria-disabled");
  }
  el("sort-select").value = current.sort;

  const error = el("folder-add-error");
  if (atLimit) {
    error.dataset.owner = LIMIT_ERROR_OWNER;
    error.textContent = FOLDER_LIMIT_MESSAGE;
    error.hidden = false;
  } else if (error.dataset.owner === LIMIT_ERROR_OWNER) {
    delete error.dataset.owner;
    error.textContent = "";
    error.hidden = true;
  }
}

function renderRoots(roots) {
  const list = el("root-list");
  list.replaceChildren();
  for (const root of roots) {
    const option = document.createElement("option");
    option.value = root.path;
    option.label = root.name;
    list.appendChild(option);
  }
}

function folderRow(folder, isCurrent) {
  const item = document.createElement("li");
  item.className = "folder-item";
  item.dataset.path = folder.path;
  if (isCurrent) {
    item.classList.add("is-current");
  }

  const info = document.createElement("button");
  info.type = "button";
  info.className = "folder-info folder-open";
  info.dataset.path = folder.path;
  info.setAttribute("aria-label", `Open ${folder.name}`);
  info.title = folder.path;

  const name = document.createElement("span");
  name.className = "folder-name";
  name.textContent = folder.name;

  const path = document.createElement("span");
  path.className = "folder-path";
  path.textContent = folder.path;

  info.append(name, path);

  const actions = document.createElement("div");
  actions.className = "folder-actions";

  const edit = document.createElement("button");
  edit.type = "button";
  edit.className = "folder-edit";
  edit.dataset.path = folder.path;
  edit.setAttribute("aria-label", `Edit ${folder.name}`);
  edit.appendChild(icon(PENCIL_PATHS));

  const remove = document.createElement("button");
  remove.type = "button";
  remove.className = "folder-remove";
  remove.dataset.path = folder.path;
  remove.setAttribute("aria-label", `Remove ${folder.name}`);
  remove.appendChild(icon(TRASH_PATHS));

  actions.append(edit, remove);
  item.append(info, actions);
  return item;
}

function folderEdit(folder, isCurrent) {
  const item = document.createElement("li");
  item.className = "folder-item is-editing";
  item.dataset.path = folder.path;
  if (isCurrent) {
    item.classList.add("is-current");
  }

  const form = document.createElement("form");
  form.className = "folder-edit-form";
  form.noValidate = true;
  form.dataset.lastField = "path";

  const pathLabel = document.createElement("label");
  pathLabel.className = "field-label";
  pathLabel.htmlFor = "folder-edit-path";
  pathLabel.textContent = "Folder path";

  const pathInput = document.createElement("input");
  pathInput.className = "folder-edit-input folder-edit-path";
  pathInput.id = "folder-edit-path";
  pathInput.name = "path";
  pathInput.type = "text";
  pathInput.setAttribute("list", "root-list");
  pathInput.spellcheck = false;
  pathInput.value = folder.path;

  const nameLabel = document.createElement("label");
  nameLabel.className = "field-label";
  nameLabel.htmlFor = "folder-edit-name";
  nameLabel.textContent = "Nickname";
  const optional = document.createElement("span");
  optional.className = "field-optional";
  optional.textContent = "(optional)";
  nameLabel.append(" ", optional);

  const nameInput = document.createElement("input");
  nameInput.className = "folder-edit-input";
  nameInput.id = "folder-edit-name";
  nameInput.name = "nickname";
  nameInput.type = "text";
  nameInput.placeholder = baseName(folder.path);
  nameInput.value = folder.name;

  const iconHead = document.createElement("div");
  iconHead.className = "folder-icon-head";

  const iconPreview = document.createElement("span");
  iconPreview.className = "folder-icon-preview";
  iconPreview.setAttribute("aria-hidden", "true");

  const iconLabel = document.createElement("span");
  iconLabel.className = "field-label";
  iconLabel.id = "folder-edit-icon-label";
  iconLabel.textContent = "Icon";

  iconHead.append(iconPreview, iconLabel);

  const iconPicker = document.createElement("div");
  iconPicker.className = "folder-icon-picker";
  iconPicker.setAttribute("role", "radiogroup");
  iconPicker.setAttribute("aria-labelledby", "folder-edit-icon-label");

  const radioInput = (value, checked) => {
    const input = document.createElement("input");
    input.className = "icon-option-input";
    input.type = "radio";
    input.name = "icon";
    input.value = value;
    input.checked = checked;
    return input;
  };

  const savedIcon = FOLDER_ICON_IDS.includes(folder.icon) ? folder.icon : "";

  const letterOption = document.createElement("label");
  letterOption.className = "icon-option";
  const letterInput = radioInput("", savedIcon === "");
  const letterGlyph = document.createElement("span");
  letterGlyph.className = "icon-option-glyph";
  letterGlyph.setAttribute("aria-hidden", "true");
  const letterName = document.createElement("span");
  letterName.className = "sr-only";
  letterOption.append(letterInput, letterGlyph, letterName);
  iconPicker.appendChild(letterOption);

  for (const id of FOLDER_ICON_IDS) {
    const option = document.createElement("label");
    option.className = "icon-option";
    option.title = FOLDER_ICON_LABELS[id];

    const glyph = document.createElement("span");
    glyph.className = "icon-option-glyph";
    glyph.setAttribute("aria-hidden", "true");
    glyph.appendChild(icon(FOLDER_ICONS[id], { className: "edge-icon", size: 16 }));

    const name = document.createElement("span");
    name.className = "sr-only";
    name.textContent = FOLDER_ICON_LABELS[id];

    option.append(radioInput(id, savedIcon === id), glyph, name);
    iconPicker.appendChild(option);
  }

  const updateIconPreview = () => {
    const draftNickname = nameInput.value.trim();
    const draftPath = pathInput.value.trim();
    const label = draftNickname || baseName(draftPath) || folder.name || baseName(folder.path);
    const letter = letterFor(label);
    const letterTitle = `Letter (${letter})`;
    letterOption.title = letterTitle;
    letterGlyph.textContent = letter;
    letterName.textContent = letterTitle;

    iconPreview.replaceChildren();
    const checked = iconPicker.querySelector('input[name="icon"]:checked');
    const selected = checked && FOLDER_ICON_IDS.includes(checked.value) ? checked.value : null;
    if (selected) {
      iconPreview.appendChild(icon(FOLDER_ICONS[selected], { className: "edge-icon", size: 16 }));
    } else {
      iconPreview.textContent = letter;
    }
  };
  pathInput.addEventListener("input", updateIconPreview);
  nameInput.addEventListener("input", updateIconPreview);
  iconPicker.addEventListener("change", updateIconPreview);
  updateIconPreview();

  const error = document.createElement("p");
  error.className = "folder-edit-error";
  error.id = "folder-edit-error";
  error.setAttribute("role", "alert");
  error.hidden = true;

  const actions = document.createElement("div");
  actions.className = "folder-edit-actions";

  const save = document.createElement("button");
  save.type = "submit";
  save.className = "primary";
  save.textContent = "Save";

  const cancel = document.createElement("button");
  cancel.type = "button";
  cancel.className = "ghost folder-edit-cancel";
  cancel.textContent = "Cancel";

  actions.append(save, cancel);
  form.append(
    pathLabel,
    pathInput,
    nameLabel,
    nameInput,
    iconHead,
    iconPicker,
    error,
    actions
  );
  item.appendChild(form);
  return item;
}

// The rows depend on three things: the saved list, the open editor, and the
// open folder (the `is-current` bar). The key names all three, so a filter
// keystroke or a status change never touches this slice.
let lastFoldersKey = null;

function foldersKey(current) {
  return JSON.stringify([
    current.root,
    current.editing,
    current.folders.map((folder) => [folder.path, folder.name, folder.icon || null]),
  ]);
}

function renderFolders(current) {
  const key = foldersKey(current);
  if (key === lastFoldersKey) {
    return;
  }

  const list = el("folder-list");
  const saved = list.closest(".saved");
  const scrollTop = saved ? saved.scrollTop : 0;
  const focused = document.activeElement;
  const liveEdit = list.querySelector(".folder-item.is-editing");

  list.replaceChildren();
  for (const folder of current.folders) {
    const isCurrent = current.root === folder.path;
    if (current.editing === folder.path) {
      // Re-attach the live form instead of rebuilding it: moving a node keeps
      // its input values, and a fresh form would drop the draft mid-typing.
      const item = liveEdit && liveEdit.dataset.path === folder.path
        ? liveEdit
        : folderEdit(folder, isCurrent);
      item.dataset.path = folder.path;
      item.classList.toggle("is-current", isCurrent);
      list.appendChild(item);
    } else {
      list.appendChild(folderRow(folder, isCurrent));
    }
  }

  if (saved) {
    saved.scrollTop = scrollTop;
  }
  if (focused && list.contains(focused)) {
    focused.focus();
  }
  el("folder-empty").hidden = current.folders.length > 0;
  lastFoldersKey = key;
}

let lastTabsKey = null;
let lastActivePath = null;

function tabsKey(current) {
  return JSON.stringify([
    current.root,
    current.tabs,
    current.tabs.map((tab) => [tabLabel(current, tab), tabIconId(current, tab)]),
  ]);
}

function renderTabs(current) {
  const key = tabsKey(current);
  if (key === lastTabsKey) {
    return;
  }

  const group = el("edge-tabs");
  const sep = document.querySelector(".edge-strip .edge-sep");
  const focused = document.activeElement;
  let focusClass = null;
  let focusPath = null;
  if (
    focused
    && focused.dataset
    && focused.dataset.path
    && (focused.classList.contains("edge-tab") || focused.classList.contains("edge-tab-close"))
  ) {
    focusClass = focused.classList.contains("edge-tab-close") ? "edge-tab-close" : "edge-tab";
    focusPath = focused.dataset.path;
  }

  group.replaceChildren();
  const hasTabs = current.tabs.length > 0;
  group.hidden = !hasTabs;
  if (sep) {
    sep.hidden = !hasTabs;
  }

  for (const path of current.tabs) {
    const label = tabLabel(current, path);
    const iconId = tabIconId(current, path);
    const isActive = current.root === path;

    const wrap = document.createElement("div");
    wrap.className = "edge-tab-wrap";

    const tile = document.createElement("button");
    tile.type = "button";
    tile.className = "edge-tab";
    tile.dataset.path = path;
    tile.setAttribute("draggable", "true");
    if (isActive) {
      tile.classList.add("is-active");
      tile.setAttribute("aria-current", "true");
    }
    tile.setAttribute("aria-label", `Show ${label}`);
    tile.title = label;
    tile.setAttribute("aria-keyshortcuts", "Alt+ArrowUp Alt+ArrowDown Backspace Delete");
    if (iconId) {
      tile.appendChild(icon(FOLDER_ICONS[iconId], { className: "edge-icon", size: 16 }));
    } else {
      tile.textContent = letterFor(label);
    }

    const close = document.createElement("button");
    close.type = "button";
    close.className = "edge-tab-close";
    close.dataset.path = path;
    const closeLabel = `Close ${label}`;
    close.setAttribute("aria-label", closeLabel);
    close.title = closeLabel;
    close.appendChild(icon(CLOSE_PATHS, { className: "folder-icon", size: 10 }));

    wrap.append(tile, close);
    group.appendChild(wrap);
  }

  if (focusClass && focusPath) {
    const match = Array.from(group.querySelectorAll(`.${focusClass}`))
      .find((node) => node.dataset.path === focusPath);
    if (match) {
      match.focus();
    }
  }

  const activeTile = group.querySelector(".edge-tab.is-active");
  if (hasTabs && current.root !== lastActivePath && activeTile) {
    activeTile.scrollIntoView({ block: "nearest", inline: "nearest" });
  }
  lastActivePath = current.root;
  lastTabsKey = key;
}

function renderRail(current) {
  const list = el("tool-list");
  const items = visibleTools(current);
  const skeletonRows = Number(list.dataset.skeletonRows || 0);
  const showSkeleton = current.scanning && current.tools.length === 0;

  list.replaceChildren();

  if (showSkeleton) {
    for (let index = 0; index < skeletonRows; index += 1) {
      const item = document.createElement("li");
      item.className = "tool-row skeleton";
      list.appendChild(item);
    }
  } else {
    items.forEach((tool, index) => {
      const item = document.createElement("li");
      item.className = "tool-row";
      item.setAttribute("role", "option");
      item.setAttribute("aria-selected", String(current.selected === tool.rel));
      item.tabIndex = index === current.active ? 0 : -1;
      item.dataset.rel = tool.rel;
      renderRowLabel(item, tool.rel);
      item.title = tool.rel;
      list.appendChild(item);
    });
  }

  const heading = el("rail-heading");
  if (current.truncated) {
    heading.textContent = `Files (${current.tools.length}+)`;
  } else if (current.tools.length > 0) {
    heading.textContent = `Files (${items.length})`;
  } else {
    heading.textContent = "Files";
  }

  const empty = el("rail-empty");
  let message = "";
  if (!showSkeleton && items.length === 0) {
    if (current.filter.trim() && current.tools.length > 0) {
      message = `No files match "${current.filter.trim()}".`;
    } else if (current.root) {
      message = "No .html files in this folder.";
    } else if (current.folders.length === 0) {
      message = "No folders saved yet. Add one in the folder manager.";
    } else {
      message = "Open a folder from the folder manager or the open-folder tiles.";
    }
  }
  empty.textContent = message;
  empty.hidden = message === "";

  const footer = el("rail-footer");
  footer.textContent = current.truncated
    ? `Showing the first ${current.tools.length} files.`
    : "";
  footer.hidden = !current.truncated;
}

function renderPane(current) {
  const header = el("pane-header");
  const frame = el("tool-frame");
  if (!current.selected || !current.toolUrl) {
    header.hidden = true;
    frame.hidden = true;
    return;
  }

  header.hidden = false;
  el("pane-path").textContent = current.selected;
  el("open-link").href = current.toolUrl;
  frame.hidden = false;

  if (frame.dataset.url !== current.toolUrl) {
    frame.dataset.url = current.toolUrl;
    frame.src = current.toolUrl;
  }
}

function renderStatus(current) {
  const status = el("status");
  const message = current.error || current.notice || "";
  status.textContent = message;
  status.dataset.tone = current.error ? "error" : "";
}

export function renderAll(current) {
  renderBar(current);
  renderRail(current);
  renderFolders(current);
  renderTabs(current);
  renderPane(current);
  renderStatus(current);
}

export { renderBar, renderRoots, el };
